# controllers/inventario_controller.py
from typing import Any
import pymysql
from controllers._errors import mysql_error_response, validation_error
from models.inventario_model import InventarioModel

TIPOS_MOVIMIENTO_VALIDOS = {"Entrada", "Salida", "Ajuste"}


class InventarioController:
    @staticmethod
    def ajustar(payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para ajustar inventario"}, 403

        tipo = payload.get("tipo")
        if tipo not in TIPOS_MOVIMIENTO_VALIDOS:
            return {"ok": False, "error": "Tipo de movimiento inválido (Entrada, Salida o Ajuste)"}, 400

        try:
            id_producto = int(payload["id_producto"])
            cantidad = int(payload["cantidad"])
        except (KeyError, TypeError, ValueError):
            return {"ok": False, "error": "id_producto y cantidad son obligatorios y deben ser enteros"}, 400

        if cantidad <= 0:
            return {"ok": False, "error": "La cantidad debe ser mayor que 0"}, 400

        motivo = (payload.get("motivo") or "").strip()
        if not motivo:
            return validation_error("motivo", "motivo_requerido", "El motivo del ajuste es obligatorio")

        try:
            res = InventarioModel.ajustar_inventario_sp(
                id_producto=id_producto,
                id_usuario=int(usuario_sesion["id_usuario"]),
                tipo=tipo,
                cantidad=cantidad,
                motivo=motivo,
            )
            return {"ok": True, "data": res}, 200
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)