# config/reset_db.py
"""Reinicia la BD desde cero (solo desarrollo/pruebas): DROP + estructura + migraciones + semillas."""
import argparse
import sys
from pathlib import Path

import pymysql

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from config.config import Config  # noqa: E402
from config.check_db import build_database, get_admin_credentials  # noqa: E402


def reset_database(skip_confirm: bool = False) -> None:
    if not skip_confirm:
        resp = input(f"Esto BORRARÁ y recreará '{Config.DB_NAME}'. ¿Continuar? [s/N]: ").strip().lower()
        if resp not in {"s", "si", "sí", "y", "yes"}:
            print("[CANCELADO] No se modificó la base de datos.")
            return
    user, password = get_admin_credentials()
    conn = pymysql.connect(host=Config.DB_HOST, port=Config.DB_PORT, user=user,
                           password=password, charset="utf8mb4", autocommit=True)
    try:
        with conn.cursor() as cur:
            cur.execute(f"DROP DATABASE IF EXISTS `{Config.DB_NAME}`")
    finally:
        conn.close()
    build_database(include_seeds=True)
    print(f"[OK] Base de datos '{Config.DB_NAME}' generada desde cero.")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Reinicia la base de datos (solo pruebas).")
    ap.add_argument("-y", "--yes", action="store_true", help="Sin confirmación.")
    reset_database(skip_confirm=ap.parse_args().yes)
