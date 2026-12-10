# config/check_db.py
"""Verifica/inicializa la BD ejecutando, en orden, los 3 bloques SQL de config/db/ (r2):
estructura-base.sql -> migraciones-alteraciones.sql -> semillas.sql (todos idempotentes)."""
import os
import re
import sys
from pathlib import Path

import pymysql
from pymysql.cursors import DictCursor

from config.config import Config, get_db_connection

DB_DIR = Path(__file__).resolve().parent / "db"
ESTRUCTURA_SQL = DB_DIR / "estructura-base.sql"
MIGRACIONES_SQL = DB_DIR / "migraciones-alteraciones.sql"
SEMILLAS_SQL = DB_DIR / "semillas.sql"

REQUIRED_TABLES = {
    "rol", "usuario", "categoria", "producto", "proveedor", "pedido",
    "detalle_pedido", "venta", "detalle_venta", "movimiento_inventario",
    "pago_venta",
}
# Última migración registrada por migraciones-alteraciones.sql
LAST_MIGRATION = "015"
REQUIRED_MIGRATIONS = ["001", "002a", "002b", "002c", "004a", "004b", "007", "008a", "008b", "009",
                       "010", "011", "012a", "012b", "013", "014", "015"]
REQUIRED_FKS = {
    "fk_usuario_rol", "fk_producto_categoria", "fk_pedido_proveedor", "fk_pedido_usuario",
    "fk_dped_pedido", "fk_dped_producto", "fk_venta_usuario", "fk_dven_venta", "fk_dven_producto",
    "fk_mov_producto", "fk_mov_usuario", "fk_pago_venta",
}
REQUIRED_CHECKS = {"ck_producto_precio_costo", "ck_producto_stock", "ck_pedido_estado", "ck_mov_tipo",
                   "ck_dped_cantidad", "ck_dven_cantidad", "ck_pago_forma", "ck_pago_monto"}
REQUIRED_PROCEDURES = {"sp_registrar_venta", "sp_recibir_pedido", "sp_ajustar_inventario",
                       "sp_desactivar_proveedor", "sp_desactivar_usuario"}
REQUIRED_ROLES = {"Administrador", "Cajero", "Encargado de Almacén"}
# Columnas que deben existir (estructuras de ventas/compras/tickets/inventario)
REQUIRED_COLUMNS = {
    "venta": {"folio", "fecha", "subtotal", "descuento", "impuestos", "total", "forma_pago", "monto_pagado"},
    "detalle_venta": {"id_venta", "id_producto", "cantidad", "precio_unitario", "subtotal"},
    "pago_venta": {"id_venta", "forma_pago", "monto"},
    "pedido": {"id_proveedor", "estado", "fecha_entrega_esperada", "fecha_recepcion"},
    "detalle_pedido": {"id_pedido", "id_producto", "cantidad", "costo_unitario"},
    "movimiento_inventario": {"id_producto", "tipo", "cantidad", "motivo", "fecha"},
    "producto": {"isbn_codigo", "stock", "stock_minimo", "stock_maximo", "imagen_url"},
    "proveedor": {"rfc", "telefono", "email", "activo"},
}


def get_admin_credentials() -> tuple[str, str]:
    """Credenciales con privilegios DDL (por defecto root)."""
    user = (os.getenv("DB_ADMIN_USER") or os.getenv("MYSQL_USER") or "root").strip().strip("\"'")
    raw = os.getenv("DB_ADMIN_PASSWORD")
    if raw is None:
        raw = os.getenv("MYSQL_PASSWORD", "")
    return user, (raw or "").strip().strip("\"'")


def connect_admin(user: str, password: str, use_db: bool = True):
    return pymysql.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        user=user,
        password=password,
        database=Config.DB_NAME if use_db else None,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=True,
    )


def exec_sql_statements(conn, sql_text: str) -> None:
    """Ejecuta sentencias SQL respetando DELIMITER y omitiendo comentarios de línea."""
    delimiter = ";"
    buffer: list[str] = []
    with conn.cursor() as cursor:
        for raw_line in sql_text.splitlines():
            stripped = raw_line.strip()
            if not stripped or stripped.startswith("--"):
                continue
            m = re.match(r"^DELIMITER\s+(\S+)$", stripped, flags=re.IGNORECASE)
            if m:
                delimiter = m.group(1)
                continue
            buffer.append(raw_line)
            joined = "\n".join(buffer).strip()
            if joined.endswith(delimiter):
                stmt = joined[: -len(delimiter)].strip()
                buffer.clear()
                if stmt:
                    cursor.execute(stmt)
        rest = "\n".join(buffer).strip()
        if rest:
            cursor.execute(rest)


def _prepare_migrations_sql(admin_user: str) -> str:
    """Sustituye la contraseña del usuario de app; omite permisos si la app usa el usuario admin."""
    text = MIGRACIONES_SQL.read_text(encoding="utf-8")
    if Config.DB_USER == admin_user:
        text = re.sub(r"-- @@PERMISOS-INICIO.*?-- @@PERMISOS-FIN", "", text, flags=re.S)
        return text
    app_pass = (Config.DB_PASSWORD or "").replace("\\", "\\\\").replace("'", "''")
    text = text.replace("CAMBIA_ESTA_CLAVE", app_pass)
    text = text.replace("'weirdo_app'", f"'{Config.DB_USER}'")
    return text


def run_sql_file(path: Path, user: str, password: str, use_db: bool, text: str | None = None) -> None:
    if not path.exists():
        raise FileNotFoundError(f"No se encontró el script SQL: {path}")
    conn = connect_admin(user, password, use_db=use_db)
    try:
        exec_sql_statements(conn, text if text is not None else path.read_text(encoding="utf-8"))
    finally:
        conn.close()


def build_database(include_seeds: bool = True) -> None:
    """Ejecuta los 3 bloques en orden como administrador."""
    admin_user, admin_pass = get_admin_credentials()
    print("[DB] estructura-base.sql ...")
    run_sql_file(ESTRUCTURA_SQL, admin_user, admin_pass, use_db=False)
    print("[DB] migraciones-alteraciones.sql ...")
    run_sql_file(MIGRACIONES_SQL, admin_user, admin_pass, use_db=True,
                 text=_prepare_migrations_sql(admin_user))
    if include_seeds:
        print("[DB] semillas.sql ...")
        run_sql_file(SEMILLAS_SQL, admin_user, admin_pass, use_db=True)


def _scalar(conn, sql: str):
    with conn.cursor() as cur:
        cur.execute(sql)
        row = cur.fetchone()
        return list(row.values())[0] if row else None


def verificar_estricto(conn) -> list[str]:
    """Verificación SOLO LECTURA. Devuelve la lista de problemas encontrados (vacía = BD consistente)."""
    problemas: list[str] = []
    db = Config.DB_NAME

    def col(sql, params=()):
        with conn.cursor() as cur:
            cur.execute(sql, params)
            return [list(r.values())[0] for r in cur.fetchall()]

    tablas = set(col("SELECT table_name FROM information_schema.tables WHERE table_schema = %s", (db,)))
    tablas = {t.lower() for t in tablas}
    faltan = sorted((REQUIRED_TABLES | {"schema_migrations"}) - tablas)
    if faltan:
        problemas.append(f"Faltan tablas: {', '.join(faltan)}")
    # Columnas
    cols = {}
    with conn.cursor() as cur:
        cur.execute("SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = %s", (db,))
        for r in cur.fetchall():
            cols.setdefault(r["t"].lower(), set()).add(r["c"].lower())
    for t, req in REQUIRED_COLUMNS.items():
        if t in tablas and (req - cols.get(t, set())):
            problemas.append(f"Tabla '{t}': faltan columnas {', '.join(sorted(req - cols.get(t, set())))}")
    # Llaves foráneas y CHECK
    if REQUIRED_TABLES <= tablas:
        fks = {x.lower() for x in col("SELECT constraint_name FROM information_schema.table_constraints WHERE table_schema = %s AND constraint_type = 'FOREIGN KEY'", (db,))}
        if REQUIRED_FKS - fks:
            problemas.append(f"Faltan llaves foráneas: {', '.join(sorted(REQUIRED_FKS - fks))}")
        cks = {x.lower() for x in col("SELECT constraint_name FROM information_schema.table_constraints WHERE table_schema = %s AND constraint_type = 'CHECK'", (db,))}
        if REQUIRED_CHECKS - cks:
            problemas.append(f"Faltan restricciones CHECK: {', '.join(sorted(REQUIRED_CHECKS - cks))}")
    # Migraciones
    if "schema_migrations" in tablas:
        aplicadas = set(col("SELECT version FROM schema_migrations"))
        pend = [m for m in REQUIRED_MIGRATIONS if m not in aplicadas]
        if pend:
            problemas.append(f"Migraciones pendientes: {', '.join(pend)} (última esperada: {LAST_MIGRATION})")
    # Procedimientos almacenados
    sps = {x.lower() for x in col("SELECT routine_name FROM information_schema.routines WHERE routine_schema = %s AND routine_type = 'PROCEDURE'", (db,))}
    if REQUIRED_PROCEDURES - sps:
        problemas.append(f"Faltan procedimientos almacenados: {', '.join(sorted(REQUIRED_PROCEDURES - sps))}")
    # Registros base
    if {"rol", "usuario", "categoria"} <= tablas:
        roles = set(col("SELECT nombre FROM rol"))
        if REQUIRED_ROLES - roles:
            problemas.append(f"Faltan roles base: {', '.join(sorted(REQUIRED_ROLES - roles))}")
        else:
            for r in sorted(REQUIRED_ROLES):
                n = col("SELECT COUNT(*) FROM usuario u JOIN rol r ON r.id_rol = u.id_rol WHERE r.nombre = %s AND u.activo = 1", (r,))[0]
                if not n:
                    problemas.append(f"No hay ningún usuario activo con el rol '{r}'")
        if not col("SELECT COUNT(*) FROM categoria")[0]:
            problemas.append("No hay categorías de producto registradas")
    return problemas


_VERIFICADO = False


def ensure_database_healthy(auto_fix: bool = True) -> bool:
    """1) Conecta  2) (opcional, idempotente y NO destructivo) aplica estructura/migraciones/semillas
    faltantes  3) verifica estrictamente. Devuelve False si la BD no es consistente."""
    global _VERIFICADO
    if _VERIFICADO:
        return True
    auto_init = auto_fix and os.getenv("DB_AUTO_INIT", "1").strip() not in {"0", "false", "no"}
    print(f"[DB] Verificando base '{Config.DB_NAME}' en {Config.DB_HOST}:{Config.DB_PORT} ...")
    try:
        conn = get_db_connection()
    except pymysql.MySQLError as exc:
        if not auto_init:
            print(f"[ERROR] No se puede conectar a la base '{Config.DB_NAME}': {exc}")
            return False
        try:
            print(f"[DB] La base/usuario no está accesible ({exc}). Inicializando (solo CREATE IF NOT EXISTS)...")
            build_database(include_seeds=True)
            conn = get_db_connection()
        except Exception as init_exc:  # noqa: BLE001
            print(f"[ERROR] Base de datos no disponible y no se pudo inicializar: {init_exc}")
            print("        Revise que MariaDB/MySQL esté encendido y las variables DB_* del .env.")
            return False
    try:
        problemas = verificar_estricto(conn)
        if problemas and auto_init:
            print("[DB] Se detectó estructura incompleta:")
            for p in problemas:
                print(f"     - {p}")
            print("[DB] Aplicando scripts idempotentes (no se borra ni modifica información existente)...")
            conn.close()
            try:
                build_database(include_seeds=True)
            except Exception as exc:  # noqa: BLE001
                print(f"[ERROR] Falló la aplicación de scripts SQL: {exc}")
                return False
            conn = get_db_connection()
            problemas = verificar_estricto(conn)
        if problemas:
            print("[ERROR] La base de datos NO está consistente; el sistema no iniciará:")
            for p in problemas:
                print(f"     - {p}")
            return False
        print("[OK] Conexión, tablas, FK/CHECK, migraciones (hasta %s), procedimientos y registros base verificados." % LAST_MIGRATION)
        _VERIFICADO = True
        return True
    except pymysql.MySQLError as exc:
        print(f"[ERROR] Fallo durante la verificación de la BD: {exc}")
        return False
    finally:
        try:
            conn.close()
        except Exception:  # noqa: BLE001
            pass


if __name__ == "__main__":
    sys.exit(0 if ensure_database_healthy(auto_fix=True) else 1)
