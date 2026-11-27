"""Instrumentação Prometheus do ORBIS.

Expõe:
- ``GET /metrics``: métricas no formato de exposição do Prometheus;
- ``GET /health``: verificação de saúde usada pelas probes do Kubernetes e
  pelo healthcheck do Docker;
- ``GET /api/simular-erro``: devolve 500 de propósito, apenas quando
  ``ORBIS_SIMULAR_ERROS=1``. Serve para demonstrar os alertas do Grafana.

As métricas HTTP usam os nomes vistos em aula (``http_requests_total`` e
``http_request_duration_seconds``). O label ``endpoint`` recebe a *regra* da
rota (ex.: ``/mapas/<int:mapa_id>``), e não o caminho real, para evitar
explosão de cardinalidade.
"""

import os
import time

from flask import Blueprint, Response, g, jsonify, request
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
from sqlalchemy import text

from backend.app.database import db


ROTAS_IGNORADAS = {"/metrics", "/health"}

HTTP_REQUESTS_TOTAL = Counter(
    "http_requests_total",
    "Total de requisições HTTP recebidas pelo ORBIS.",
    ["method", "endpoint", "status"],
)
HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "http_request_duration_seconds",
    "Duração das requisições HTTP em segundos.",
    ["method", "endpoint"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10),
)

USUARIOS_CADASTRADOS_TOTAL = Counter(
    "orbis_usuarios_cadastrados_total",
    "Usuários cadastrados com sucesso.",
)
LOGINS_TOTAL = Counter(
    "orbis_logins_total",
    "Tentativas de login por resultado.",
    ["resultado"],
)
MAPAS_CRIADOS_TOTAL = Counter(
    "orbis_mapas_criados_total",
    "Mapas natais calculados e salvos com sucesso.",
)
CALCULO_MAPA_SECONDS = Histogram(
    "orbis_calculo_mapa_seconds",
    "Tempo gasto calculando um mapa natal (Swiss Ephemeris).",
    buckets=(0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5),
)

# Garante que as séries existam (com valor 0) desde o início do processo,
# assim os painéis e alertas não ficam com "No data".
for _resultado in ("sucesso", "falha"):
    LOGINS_TOTAL.labels(resultado=_resultado)


observabilidade_bp = Blueprint("observabilidade", __name__)


@observabilidade_bp.get("/metrics")
def metrics():
    return Response(generate_latest(), mimetype=CONTENT_TYPE_LATEST)


@observabilidade_bp.get("/health")
def health():
    try:
        db.session.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001 - qualquer falha de banco = não saudável
        db.session.rollback()
        return jsonify(status="erro", banco="indisponivel"), 503
    return jsonify(status="ok", banco="ok")


@observabilidade_bp.get("/api/simular-erro")
def simular_erro():
    if os.getenv("ORBIS_SIMULAR_ERROS") != "1":
        return jsonify(erro="Simulação de erros desativada."), 404
    return jsonify(erro="Erro simulado para demonstrar os alertas."), 500


def _endpoint_atual() -> str:
    regra = request.url_rule
    if regra is not None:
        return regra.rule
    # Rotas do React são servidas pelo handler de 404 (ver backend/app/__init__.py).
    from backend.app.frontend import eh_rota_spa

    return "spa" if eh_rota_spa(request.path) else "nao_encontrado"


def init_metrics(app) -> None:
    """Registra o blueprint de observabilidade e os hooks de medição."""

    app.register_blueprint(observabilidade_bp)

    @app.before_request
    def _iniciar_cronometro():
        g._orbis_inicio = time.perf_counter()

    @app.after_request
    def _registrar_metricas(response):
        inicio = g.pop("_orbis_inicio", None)
        endpoint = _endpoint_atual()
        if inicio is None or endpoint in ROTAS_IGNORADAS:
            return response
        HTTP_REQUESTS_TOTAL.labels(
            method=request.method,
            endpoint=endpoint,
            status=str(response.status_code),
        ).inc()
        HTTP_REQUEST_DURATION_SECONDS.labels(
            method=request.method,
            endpoint=endpoint,
        ).observe(time.perf_counter() - inicio)
        return response
