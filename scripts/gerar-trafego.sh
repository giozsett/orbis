#!/usr/bin/env bash
# Gera tráfego no ORBIS para popular os dashboards do Grafana.
#
# Uso:  ./scripts/gerar-trafego.sh                   (5 minutos, tráfego normal)
#       ./scripts/gerar-trafego.sh --erros           (inclui muitos 500 -> dispara OrbisAltaTaxaErros)
#       URL=http://localhost:5000 ./scripts/gerar-trafego.sh   (Docker Compose)
#       DURACAO=120 ./scripts/gerar-trafego.sh
set -uo pipefail

URL="${URL:-http://localhost:8080}"
DURACAO="${DURACAO:-300}"
ERROS=0
[[ "${1:-}" == "--erros" ]] && ERROS=1

COOKIES="$(mktemp)"
trap 'rm -f "$COOKIES"' EXIT

if ! curl -fsS "$URL/health" >/dev/null; then
  echo "ERRO: $URL/health não respondeu. O app está no ar? (port-forward ativo?)" >&2
  exit 1
fi

EMAIL="demo-$(date +%s)@orbis.dev"
echo "Cadastrando usuária de teste $EMAIL"
curl -s -o /dev/null -c "$COOKIES" -b "$COOKIES" -H "X-Requested-With: XMLHttpRequest" \
  -d "nome=Demo&email=$EMAIL&senha=segredo123&confirmacao_senha=segredo123" "$URL/acesso/cadastro"

# Cidade: busca a primeira sugestão para "Lins" na API de localizações.
CIDADE_ID="$(curl -s "$URL/api/localizacoes/cidades?q=Lins" | python3 -c 'import json,sys; d=json.load(sys.stdin); c=(d.get("cidades") or [{}])[0]; print(c.get("id",""))' 2>/dev/null || true)"

echo "Gerando tráfego em $URL por ${DURACAO}s (erros=$ERROS). Ctrl+C para parar."
FIM=$(( $(date +%s) + DURACAO ))
i=0
while [[ $(date +%s) -lt $FIM ]]; do
  i=$((i + 1))
  curl -s -o /dev/null -b "$COOKIES" "$URL/login"
  curl -s -o /dev/null -b "$COOKIES" -H "Accept: application/json" "$URL/acesso/sessao"
  curl -s -o /dev/null -b "$COOKIES" -H "Accept: application/json" "$URL/mapas"
  curl -s -o /dev/null "$URL/api/localizacoes/paises"
  curl -s -o /dev/null "$URL/api/localizacoes/cidades?q=Sao"
  curl -s -o /dev/null "$URL/pagina-que-nao-existe"

  # Login com sucesso e com falha (métrica orbis_logins_total)
  curl -s -o /dev/null -c "$COOKIES" -b "$COOKIES" -H "X-Requested-With: XMLHttpRequest" \
    -d "email=$EMAIL&senha=segredo123" "$URL/acesso/login"
  if (( i % 3 == 0 )); then
    curl -s -o /dev/null -H "X-Requested-With: XMLHttpRequest" -d "email=$EMAIL&senha=errada" "$URL/acesso/login"
  fi

  # A cada 5 voltas cria um mapa natal (métricas orbis_mapas_criados_total e orbis_calculo_mapa_seconds)
  if (( i % 5 == 0 )) && [[ -n "$CIDADE_ID" ]]; then
    curl -s -o /dev/null -b "$COOKIES" -H "Content-Type: application/json" \
      -d "{\"nome\":\"Demo $i\",\"data_nascimento\":\"1999-0$(( (i % 9) + 1 ))-15\",\"horario_nascimento\":\"14:30\",\"local_nascimento\":\"Lins - SP\",\"cidade_id\":\"$CIDADE_ID\",\"pais_codigo\":\"BR\"}" \
      "$URL/mapas"
  fi

  if (( ERROS == 1 )); then
    for _ in 1 2 3; do curl -s -o /dev/null "$URL/api/simular-erro"; done
  fi

  (( i % 10 == 0 )) && echo "  $i rodadas..."
  sleep 0.5
done
echo "Fim: $i rodadas."
