# app/__init__.py
import os
from datetime import date, datetime
from decimal import Decimal
from flask import Flask
from flask.json.provider import DefaultJSONProvider
from flask_cors import CORS
from config.config import Config
from config.check_db import ensure_database_healthy
from app.routes import register_routes


class _Json(DefaultJSONProvider):
    """Decimal -> número (no cadena); fechas en ISO local sin zona."""

    @staticmethod
    def default(o):
        if isinstance(o, Decimal):
            return float(o)
        if isinstance(o, datetime):
            return o.strftime("%Y-%m-%d %H:%M:%S")
        if isinstance(o, date):
            return o.isoformat()
        return DefaultJSONProvider.default(o)


def create_app() -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)
    app.json = _Json(app)
    app.json.ensure_ascii = False
    # Sesión por cookie: el frontend debe enviar credentials: 'include'
    CORS(app, origins=Config.CORS_ORIGINS, supports_credentials=True)

    # Evita ejecutar doble reparación en el proceso padre del auto-reloader de Flask
    if not ensure_database_healthy(auto_fix=True):
        raise SystemExit("[FATAL] Base de datos no disponible o inconsistente. Corrija lo indicado arriba y reinicie.")

    register_routes(app)
    return app
