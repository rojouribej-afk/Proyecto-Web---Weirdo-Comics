# config/config.py
import os
from pathlib import Path
from datetime import timedelta
import pymysql
from pymysql.cursors import DictCursor

try:  # Carga backend/.env ANTES de leer variables (Config se evalúa al importar)
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:
    pass


class Config:
    """Configuración base de la aplicación y conexión a MySQL."""

    # Seguridad y sesión (cookie HTTPOnly usada por el frontend)
    SECRET_KEY = os.getenv("SECRET_KEY", "cambia-esta-clave-secreta-en-produccion")
    PERMANENT_SESSION_LIFETIME = timedelta(hours=8)
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"

    # Conexión MySQL (usuario weirdo_app con permisos acotados según migración 003)
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = int(os.getenv("DB_PORT", "3306"))
    DB_USER = os.getenv("DB_USER", "weirdo_app")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_NAME = os.getenv("DB_NAME", "weirdo_comics")
    DB_CHARSET = "utf8mb4"

    # Regla de negocio: paginación fija de 50 registros
    PAGE_SIZE = 50

    # Orígenes permitidos (frontend Vite); separados por coma
    CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]


def get_db_connection():
    """Retorna una nueva conexión PyMySQL en utf8mb4 con DictCursor y autocommit desactivado."""
    return pymysql.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        user=Config.DB_USER,
        password=Config.DB_PASSWORD,
        database=Config.DB_NAME,
        charset=Config.DB_CHARSET,
        cursorclass=DictCursor,
        autocommit=False,
    )