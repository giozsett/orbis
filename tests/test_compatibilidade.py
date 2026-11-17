from datetime import date, time

import pytest

from backend.app import create_app
from backend.app.config import TestingConfig
from backend.app.database import db
from backend.models import MapaNatal, Usuario
from backend.services.compatibilidade_service import (
    CompatibilidadeError,
    calcular_compatibilidade,
    calcular_tarot_dupla,
)
from backend.services.matriz_destino_service import calcular_matriz_destino, calcular_matriz_dupla

JSON = {"Accept": "application/json"}


def _mapa(graus, ascendente=None):
    dados = {"planetas": [{"nome": nome, "grau": grau} for nome, grau in graus.items()]}
    if ascendente is not None:
        dados["ascendente"] = {"nome": "Ascendente", "grau": ascendente}
    return dados


def _topico(resultado, id_topico):
    return next(topico for topico in resultado["topicos"] if topico["id"] == id_topico)


def test_sem_contatos_fica_na_base_do_topico():
    # nenhuma distância entre os pontos cai dentro de um orbe
    a = _mapa({"Sol": 0, "Lua": 30})
    b = _mapa({"Sol": 40, "Lua": 75})
    resultado = calcular_compatibilidade(a, b, "Ana", "Bia")

    assert _topico(resultado, "amor")["nota"] == 50
    assert _topico(resultado, "amor")["aspectos"] == []
    assert _topico(resultado, "quimica")["nota"] == 30


def test_pontos_sao_peso_vezes_forca_vezes_natureza():
    # Vênus de Ana em trígono exato com Marte de Bia: 14 × 1,0 × 1,0 no amor
    a = _mapa({"Sol": 0, "Lua": 30, "Vênus": 10})
    b = _mapa({"Sol": 40, "Lua": 75, "Marte": 130})
    amor = _topico(calcular_compatibilidade(a, b, "Ana", "Bia"), "amor")

    contato = amor["aspectos"][0]
    assert (contato["planeta_a"], contato["planeta_b"], contato["tipo"]) == ("Vênus", "Marte", "trígono")
    assert contato["pontos"] == 14
    assert amor["nota"] == 64
    assert contato["texto"] == "O afeto de Ana e o desejo de agir de Bia fluem juntos sem esforço."


def test_orbe_largo_enfraquece_e_quadratura_subtrai():
    # quadratura a 6° (limite do orbe): força mínima 0,3 → 14 × 0,3 × −0,9 = −3,8
    a = _mapa({"Sol": 0, "Lua": 30, "Vênus": 10})
    b = _mapa({"Sol": 40, "Lua": 75, "Marte": 106})
    resultado = calcular_compatibilidade(a, b, "Ana", "Bia")

    assert _topico(resultado, "amor")["aspectos"][0]["pontos"] == -3.8
    assert _topico(resultado, "amor")["nota"] == 46
    # na química a mesma tensão soma: 16 × 0,3 × 0,5 = 2,4
    assert _topico(resultado, "quimica")["aspectos"][0]["pontos"] == 2.4


def test_par_vale_nos_dois_sentidos_e_geral_e_a_media():
    a = _mapa({"Sol": 0, "Lua": 120}, ascendente=200)
    b = _mapa({"Sol": 120, "Lua": 0})
    resultado = calcular_compatibilidade(a, b, "Ana", "Bia")
    amor = _topico(resultado, "amor")

    pares = {(c["planeta_a"], c["planeta_b"]) for c in amor["aspectos"]}
    assert {("Sol", "Lua"), ("Lua", "Sol")} <= pares
    notas = [topico["nota"] for topico in resultado["topicos"]]
    assert resultado["geral"]["nota"] == round(sum(notas) / len(notas))
    assert all(0 <= nota <= 100 for nota in notas)


def test_mapa_sem_posicoes_gera_erro():
    with pytest.raises(CompatibilidadeError):
        calcular_compatibilidade({"planetas": []}, _mapa({"Sol": 0, "Lua": 1}), "Ana", "Bia")


@pytest.fixture
def cliente():
    app = create_app(TestingConfig)
    with app.app_context():
        usuario = Usuario(nome="Teste", email="teste@orbis.dev", senha_hash="x")
        outro = Usuario(nome="Outro", email="outro@orbis.dev", senha_hash="x")
        db.session.add_all([usuario, outro])
        db.session.flush()

        def criar(dono, nome, dados):
            mapa = MapaNatal(
                usuario_id=dono.id,
                nome=nome,
                data_nascimento=date(1990, 8, 15),
                horario_nascimento=time(10, 30),
                local_nascimento="São Paulo, SP",
                dados=dados,
                status="concluido",
            )
            db.session.add(mapa)
            return mapa

        ana = criar(usuario, "Ana", _mapa({"Sol": 0, "Lua": 30, "Vênus": 10}))
        bia = criar(usuario, "Bia", _mapa({"Sol": 40, "Lua": 75, "Marte": 130}))
        vazio = criar(usuario, "Vazio", {"planetas": []})
        alheio = criar(outro, "Alheio", _mapa({"Sol": 0, "Lua": 30}))
        db.session.commit()
        ids = {"usuario": usuario.id, "ana": ana.id, "bia": bia.id, "vazio": vazio.id, "alheio": alheio.id}
        yield app.test_client(), ids
        db.drop_all()


def _entrar(cliente, usuario_id):
    with cliente.session_transaction() as sessao:
        sessao["usuario_id"] = usuario_id


def test_rota_exige_login(cliente):
    api, ids = cliente
    assert api.get(f"/mapas/compatibilidade?a={ids['ana']}&b={ids['bia']}", headers=JSON).status_code == 401


def test_rota_compara_dois_mapas(cliente):
    api, ids = cliente
    _entrar(api, ids["usuario"])
    resposta = api.get(f"/mapas/compatibilidade?a={ids['ana']}&b={ids['bia']}", headers=JSON)
    dados = resposta.get_json()

    assert resposta.status_code == 200
    assert dados["mapas"] == {"a": {"id": ids["ana"], "nome": "Ana"}, "b": {"id": ids["bia"], "nome": "Bia"}}
    assert [topico["id"] for topico in dados["topicos"]] == [
        "amor", "amizade", "comunicacao", "quimica", "trabalho", "longo_prazo",
    ]
    assert dados["topicos"][0]["nota"] == 64
    assert len(dados["metodo"]["aspectos"]) == 5


def test_rota_valida_escolha_dos_mapas(cliente):
    api, ids = cliente
    _entrar(api, ids["usuario"])
    consultar = lambda a, b: api.get(f"/mapas/compatibilidade?a={a}&b={b}", headers=JSON).status_code

    assert api.get("/mapas/compatibilidade", headers=JSON).status_code == 400
    assert consultar(ids["ana"], ids["ana"]) == 400
    assert consultar(ids["ana"], 999) == 404
    assert consultar(ids["ana"], ids["alheio"]) == 404
    assert consultar(ids["ana"], ids["vazio"]) == 422


def _casas_iguais():
    return [{"numero": numero, "grau": 30 * (numero - 1)} for numero in range(1, 13)]


def test_planeta_na_casa_chave_do_outro_soma_pontos_fixos():
    # Vênus de Ana a 205° cai na Casa 7 de Bia (180°–210°): +5 no amor, sem aspecto envolvido
    a = _mapa({"Sol": 0, "Lua": 30, "Vênus": 205})
    b = {**_mapa({"Sol": 40, "Lua": 75}), "casas": _casas_iguais()}
    amor = _topico(calcular_compatibilidade(a, b, "Ana", "Bia"), "amor")

    assert amor["casas"] == [{
        "planeta": "Vênus", "de": "a", "casa": 7, "pontos": 5,
        "texto": "O afeto de Ana cai na Casa 7 de Bia, a área das parcerias.",
    }]
    assert (amor["soma_aspectos"], amor["soma_casas"], amor["nota"]) == (0, 5, 55)


def test_sem_cuspides_as_casas_ficam_de_fora():
    a = _mapa({"Sol": 0, "Lua": 30, "Vênus": 205})
    b = _mapa({"Sol": 40, "Lua": 75})
    assert _topico(calcular_compatibilidade(a, b, "Ana", "Bia"), "amor")["casas"] == []


def test_tarot_da_dupla_soma_arcanos_e_matrizes():
    ana, bia = date(1990, 8, 15), date(1992, 3, 4)
    tarot = calcular_tarot_dupla(ana, bia)
    dupla = calcular_matriz_dupla(ana, bia)

    # 15/08/1990 soma 33 → 6; 04/03/1992 soma 28 → 10; relação 6 + 10 = 16
    assert (tarot["pessoal_a"], tarot["pessoal_b"], tarot["relacao"]) == (6, 10, 16)
    # dia 15 + 4 = 19, mês 8 + 3 = 11, ano 19 + 21 = 40 → 4
    assert [dupla["pontos"][p] for p in "ABC"] == [19, 11, 4]
    assert tarot["essencia"] == dupla["pontos"]["E"]
    assert set(tarot["catalogo"]) >= {6, 10, 16, tarot["essencia"], tarot["amor"], tarot["dinheiro"]}
    # a matriz individual continua igual depois de separar a montagem
    assert calcular_matriz_destino(ana)["pontos"]["E"] == 12


def test_rota_traz_o_tarot_da_dupla(cliente):
    api, ids = cliente
    _entrar(api, ids["usuario"])
    tarot = api.get(f"/mapas/compatibilidade?a={ids['ana']}&b={ids['bia']}", headers=JSON).get_json()["tarot"]
    assert tarot["pessoal_a"] == tarot["pessoal_b"] == 6
    assert tarot["relacao"] == 12
    assert "6" in tarot["catalogo"]
