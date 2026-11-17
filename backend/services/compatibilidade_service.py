"""Compatibilidade entre dois mapas (sinastria), determinística e sem IA.

Para cada tópico: nota = base + soma dos pontos de cada aspecto cruzado,
onde pontos = peso do par × força (exatidão do orbe) × natureza do aspecto.
As casas somam pontos fixos quando um planeta de um mapa cai numa casa-chave do outro.
Pesos, orbes e textos ficam em backend/data/compatibilidade.json.

O tarot da dupla é uma leitura à parte, pela data de nascimento, e não entra na nota.
"""

from datetime import date
from functools import lru_cache
import json
from pathlib import Path

from backend.services.arcano_pessoal_service import calcular_arcano_pessoal, obter_arcano, reduzir_arcano
from backend.services.matriz_destino_service import calcular_matriz_destino, calcular_matriz_dupla


CAMINHO_CATALOGO = Path(__file__).resolve().parents[1] / "data" / "compatibilidade.json"
PONTOS_BASE = "ABCDE"


class CompatibilidadeError(ValueError):
    """Algum dos mapas não tem posições suficientes para a comparação."""


@lru_cache(maxsize=1)
def carregar_catalogo() -> dict:
    with CAMINHO_CATALOGO.open(encoding="utf-8") as arquivo:
        return json.load(arquivo)


def _pontos_do_mapa(dados: dict | None) -> dict[str, dict]:
    dados = dados or {}
    pontos = {
        planeta["nome"]: planeta
        for planeta in dados.get("planetas") or []
        if planeta.get("nome") and planeta.get("grau") is not None
    }
    ascendente = dados.get("ascendente") or {}
    if ascendente.get("grau") is not None:
        pontos["Ascendente"] = ascendente
    if "Sol" not in pontos or "Lua" not in pontos:
        raise CompatibilidadeError("Um dos mapas não tem posições planetárias calculadas.")
    return pontos


def _cuspides(dados: dict | None) -> list[float]:
    casas = sorted((dados or {}).get("casas") or [], key=lambda casa: casa.get("numero", 0))
    graus = [casa.get("grau") for casa in casas]
    return graus if len(graus) == 12 and None not in graus else []


def _casa_de(grau: float, cuspides: list[float]) -> int:
    for indice, inicio in enumerate(cuspides):
        arco = (cuspides[(indice + 1) % 12] - inicio) % 360
        if (grau - inicio) % 360 < arco:
            return indice + 1
    return 12


def _frase(texto: str) -> str:
    return texto[0].upper() + texto[1:]


def _sobreposicoes(topico: dict, lados: list[tuple], catalogo: dict) -> list[dict]:
    """Planetas de um mapa que caem nas casas-chave do outro; `lados` traz os dois sentidos."""
    achados = []
    for de, pontos, cuspides, dono, outro in lados:
        if not cuspides:
            continue
        for planeta, casa, peso in topico.get("casas", []):
            if planeta in pontos and _casa_de(pontos[planeta]["grau"], cuspides) == casa:
                achados.append({
                    "planeta": planeta,
                    "de": de,
                    "casa": casa,
                    "pontos": peso,
                    "texto": _frase(catalogo["texto_casa"].format(
                        tema=catalogo["temas"].get(planeta, planeta),
                        dono=dono,
                        outro=outro,
                        casa=casa,
                        tema_casa=catalogo["temas_casas"][str(casa)],
                    )),
                })
    achados.sort(key=lambda achado: achado["pontos"], reverse=True)
    return achados


def _aspecto(grau_a: float, grau_b: float, catalogo: dict) -> dict | None:
    distancia = abs(grau_a - grau_b) % 360
    distancia = min(distancia, 360 - distancia)
    for aspecto in catalogo["aspectos"]:
        orbe = abs(distancia - aspecto["angulo"])
        if orbe <= aspecto["orbe"]:
            minima = catalogo["forca_minima"]
            forca = 1 - (1 - minima) * orbe / aspecto["orbe"]
            return {**aspecto, "orbe_real": orbe, "forca": forca}
    return None


def _faixa(nota: int, catalogo: dict) -> str:
    return next(faixa["rotulo"] for faixa in catalogo["faixas"] if nota >= faixa["minimo"])


def _texto(modelo: str, catalogo: dict, planeta_a: str, planeta_b: str, nome_a: str, nome_b: str) -> str:
    return _frase(modelo.format(
        tema_a=catalogo["temas"].get(planeta_a, planeta_a),
        tema_b=catalogo["temas"].get(planeta_b, planeta_b),
        a=nome_a,
        b=nome_b,
    ))


def _calcular_topico(topico: dict, pontos_a: dict, pontos_b: dict, nome_a: str, nome_b: str, catalogo: dict, lados: list[tuple]) -> dict:
    naturezas = topico.get("naturezas", {})
    textos = {**catalogo["textos"], **topico.get("textos", {})}
    contatos = []
    vistos = set()

    for primeiro, segundo, peso in topico["pesos"]:
        # o par vale nos dois sentidos: Vênus de A com Marte de B e Marte de A com Vênus de B
        for planeta_a, planeta_b in ((primeiro, segundo), (segundo, primeiro)):
            if (planeta_a, planeta_b) in vistos:
                continue
            vistos.add((planeta_a, planeta_b))
            if planeta_a not in pontos_a or planeta_b not in pontos_b:
                continue
            aspecto = _aspecto(pontos_a[planeta_a]["grau"], pontos_b[planeta_b]["grau"], catalogo)
            if aspecto is None:
                continue
            natureza = naturezas.get(aspecto["tipo"], aspecto["natureza"])
            contatos.append({
                "planeta_a": planeta_a,
                "planeta_b": planeta_b,
                "tipo": aspecto["tipo"],
                "orbe": round(aspecto["orbe_real"], 2),
                "peso": peso,
                "forca": round(aspecto["forca"], 2),
                "natureza": natureza,
                "pontos": round(peso * aspecto["forca"] * natureza, 1),
                "texto": _texto(textos[aspecto["tipo"]], catalogo, planeta_a, planeta_b, nome_a, nome_b),
            })

    contatos.sort(key=lambda contato: abs(contato["pontos"]), reverse=True)
    casas = _sobreposicoes(topico, lados, catalogo)
    soma_aspectos = round(sum(contato["pontos"] for contato in contatos), 1)
    soma_casas = sum(achado["pontos"] for achado in casas)
    soma = round(soma_aspectos + soma_casas, 1)
    nota = max(0, min(100, round(topico["base"] + soma)))
    nivel = "alto" if nota >= 65 else "medio" if nota >= 45 else "baixo"

    return {
        "id": topico["id"],
        "nome": topico["nome"],
        "o_que_conta": topico["o_que_conta"],
        "base": topico["base"],
        "soma": soma,
        "soma_aspectos": soma_aspectos,
        "soma_casas": soma_casas,
        "nota": nota,
        "faixa": _faixa(nota, catalogo),
        "resumo": topico["resumos"][nivel],
        "aspectos": contatos,
        "casas": casas,
    }


def _metodo(catalogo: dict) -> dict:
    return {
        "forca_minima": catalogo["forca_minima"],
        "aspectos": [
            {chave: aspecto[chave] for chave in ("tipo", "angulo", "orbe", "natureza")}
            for aspecto in catalogo["aspectos"]
        ],
    }


def calcular_compatibilidade(dados_a: dict | None, dados_b: dict | None, nome_a: str, nome_b: str) -> dict:
    catalogo = carregar_catalogo()
    pontos_a = _pontos_do_mapa(dados_a)
    pontos_b = _pontos_do_mapa(dados_b)
    lados = [
        ("a", pontos_a, _cuspides(dados_b), nome_a, nome_b),
        ("b", pontos_b, _cuspides(dados_a), nome_b, nome_a),
    ]

    topicos = [
        _calcular_topico(topico, pontos_a, pontos_b, nome_a, nome_b, catalogo, lados)
        for topico in catalogo["topicos"]
    ]
    geral = round(sum(topico["nota"] for topico in topicos) / len(topicos))

    return {
        "geral": {"nota": geral, "faixa": _faixa(geral, catalogo)},
        "topicos": topicos,
        "metodo": _metodo(catalogo),
    }


def calcular_tarot_dupla(data_a: date, data_b: date) -> dict:
    """Arcanos pessoais, arcano da relação e os pontos-chave da matriz somada das duas pessoas."""
    pessoal_a = calcular_arcano_pessoal(data_a)
    pessoal_b = calcular_arcano_pessoal(data_b)
    dupla = calcular_matriz_dupla(data_a, data_b)
    pontos_a = calcular_matriz_destino(data_a)["pontos"]
    pontos_b = calcular_matriz_destino(data_b)["pontos"]
    em_comum = sorted({pontos_a[p] for p in PONTOS_BASE} & {pontos_b[p] for p in PONTOS_BASE})

    resultado = {
        "pessoal_a": pessoal_a,
        "pessoal_b": pessoal_b,
        "relacao": reduzir_arcano(pessoal_a + pessoal_b),
        "essencia": dupla["pontos"]["E"],
        "amor": dupla["canais"]["amor"]["canal"],
        "dinheiro": dupla["canais"]["dinheiro"]["canal"],
    }
    usados = set(resultado.values()) | set(em_comum)
    resultado["em_comum"] = em_comum
    resultado["catalogo"] = {numero: obter_arcano(numero) for numero in sorted(usados)}
    return resultado
