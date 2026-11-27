import pytest

from backend.app import create_app
from backend.app.config import TestingConfig


@pytest.fixture
def client():
    app = create_app(TestingConfig)
    with app.test_client() as client:
        yield client


def test_health_responde_ok_com_banco_disponivel(client):
    resposta = client.get("/health")

    assert resposta.status_code == 200
    assert resposta.get_json() == {"status": "ok", "banco": "ok"}


def test_metrics_expoe_requisicoes_com_endpoint_normalizado(client):
    client.get("/mapas/123", headers={"Accept": "application/json"})

    corpo = client.get("/metrics").get_data(as_text=True)

    assert "http_requests_total" in corpo
    assert "http_request_duration_seconds_bucket" in corpo
    assert 'endpoint="/mapas/<int:mapa_id>"' in corpo
    assert 'endpoint="/mapas/123"' not in corpo
    assert "orbis_logins_total" in corpo


def test_metrics_e_health_nao_sao_contados(client):
    client.get("/health")
    client.get("/metrics")

    corpo = client.get("/metrics").get_data(as_text=True)

    assert 'endpoint="/metrics"' not in corpo
    assert 'endpoint="/health"' not in corpo


def test_simular_erro_desativado_por_padrao(client, monkeypatch):
    monkeypatch.delenv("ORBIS_SIMULAR_ERROS", raising=False)

    assert client.get("/api/simular-erro").status_code == 404


def test_simular_erro_ativo_retorna_500(client, monkeypatch):
    monkeypatch.setenv("ORBIS_SIMULAR_ERROS", "1")

    assert client.get("/api/simular-erro").status_code == 500


def test_login_com_falha_incrementa_metrica(client):
    client.post(
        "/acesso/login",
        data={"email": "ninguem@example.com", "senha": "errada"},
        headers={"X-Requested-With": "XMLHttpRequest"},
    )

    corpo = client.get("/metrics").get_data(as_text=True)
    linhas = [l for l in corpo.splitlines() if l.startswith('orbis_logins_total{resultado="falha"}')]

    assert linhas and float(linhas[0].split()[-1]) >= 1
