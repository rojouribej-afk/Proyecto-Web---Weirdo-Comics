# controllers/_errors.py
"""Traducción homogénea de errores MySQL a respuestas HTTP (422/409/400)."""
from typing import Any
import pymysql

_CHECK_ERRNOS = {3819, 4025}  # CHECK violado (MySQL / MariaDB)


def mysql_error_response(exc: pymysql.MySQLError) -> tuple[dict[str, Any], int]:
    errno = exc.args[0] if exc.args else 0
    msg = exc.args[1] if len(exc.args) > 1 else str(exc)
    if errno == 1644:  # SIGNAL SQLSTATE '45000' de procedimientos almacenados
        return {"ok": False, "code": "regla_negocio", "error": msg}, 422
    if errno == 1062:
        if "isbn" in msg.lower():
            return {"ok": False, "code": "isbn_duplicado", "field": "isbn_codigo",
                    "error": "Ya existe un producto con ese ISBN/código"}, 409
        if "rfc" in msg.lower():
            return {"ok": False, "code": "rfc_duplicado", "field": "rfc", "error": "Ya existe un proveedor con ese RFC / CNT"}, 409
        if "email" in msg.lower():
            return {"ok": False, "code": "email_duplicado", "field": "email",
                    "error": "Ya existe un usuario con ese correo"}, 409
        return {"ok": False, "code": "duplicado", "error": "Registro duplicado"}, 409
    if errno in _CHECK_ERRNOS:
        return {"ok": False, "code": "restriccion", "error": "Los datos no cumplen una regla de la base de datos"}, 422
    if errno in (1451, 1452):
        return {"ok": False, "code": "referencia", "error": "Referencia inválida o registro en uso"}, 409
    return {"ok": False, "code": "error_bd", "error": msg}, 400


def validation_error(field: str, code: str, message: str) -> tuple[dict[str, Any], int]:
    return {"ok": False, "code": code, "field": field, "error": message}, 422
