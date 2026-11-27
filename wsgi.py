"""Ponto de entrada WSGI usado pelo gunicorn nos containers."""

from backend.app import create_app
from backend.app.config import ProductionConfig


app = create_app(ProductionConfig)
