import time
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, render_template, request
from sqlalchemy.exc import IntegrityError, OperationalError, ProgrammingError


project_root = Path(__file__).resolve().parents[2]
load_dotenv(project_root / ".env")

from backend.app.config import Config
from backend.app.database import db


def create_app(config_object=Config):
    """Cria e configura a aplicação Flask."""

    app = Flask(
        __name__,
        template_folder=str(project_root / "frontend" / "templates"),
        static_folder=str(project_root / "frontend" / "dist" / "assets"),
        static_url_path="/assets",
    )
    app.config.from_object(config_object)

    db.init_app(app)

    from backend.models import Usuario, MapaNatal, ChatMensagem, ChatDia, Interpretation

    with app.app_context():
        _criar_tabelas_com_retentativa(app)
        from backend.app.schema_upgrade import aplicar_atualizacoes_aditivas

        aplicar_atualizacoes_aditivas()

    from backend.app.metrics import init_metrics

    init_metrics(app)

    from backend.routes.auth import auth_bp
    from backend.routes.charts import charts_bp
    from backend.routes.localizacoes import localizacoes_bp
    from backend.routes.pages import pages_bp

    app.register_blueprint(pages_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(charts_bp)
    app.register_blueprint(localizacoes_bp)

    @app.errorhandler(404)
    def pagina_nao_encontrada(_error):
        from backend.app.frontend import eh_rota_spa, servir_spa

        if request.method == "GET" and eh_rota_spa(request.path):
            return servir_spa()
        return render_template("erro.html"), 404

    @app.errorhandler(500)
    def erro_interno(_error):
        return render_template("erro.html"), 500

    return app


def _criar_tabelas_com_retentativa(app, tentativas=15, intervalo_segundos=2):
    """Cria as tabelas aguardando o banco ficar disponível.

    Em containers o Postgres pode ainda estar subindo quando o app inicia
    (no Kubernetes não existe ``depends_on``), e duas réplicas podem tentar
    criar as mesmas tabelas ao mesmo tempo no primeiro boot. Nos dois casos
    basta tentar novamente após alguns segundos.
    """

    for tentativa in range(1, tentativas + 1):
        try:
            db.create_all()
            return
        except (OperationalError, ProgrammingError, IntegrityError) as erro:
            db.session.rollback()
            if tentativa == tentativas:
                raise
            app.logger.warning(
                "Banco indisponível (tentativa %s/%s): %s",
                tentativa, tentativas, erro.__class__.__name__,
            )
            time.sleep(intervalo_segundos)
