# controllers/proveedor_controller.py
from typing import Any
import pymysql
from controllers._errors import mysql_error_response, validation_error
from models.proveedor_model import ProveedorModel


import re

_RFC = re.compile(r"^[A-Za-z0-9]{6,13}$")


def _validar(nombre, rfc, telefono, email):
    """CP 06/07: obligatorios, correo, teléfono >= 10 dígitos y RFC/CNT 6-13 alfanuméricos."""
    if not nombre:
        return validation_error("nombre", "nombre_requerido", "El nombre del proveedor es obligatorio")
    if not rfc or not _RFC.match(rfc):
        return validation_error("rfc", "rfc_invalido", "El RFC / CNT es obligatorio: 6 a 13 caracteres alfanuméricos sin espacios")
    if len(re.sub(r"\D", "", telefono or "")) < 10:
        return validation_error("telefono", "telefono_invalido", "El teléfono debe tener al menos 10 dígitos")
    if not email or not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$", email):
        return validation_error("email", "email_invalido", "Correo electrónico con formato inválido")
    return None


class ProveedorController:
    @staticmethod
    def listar(
        search: str | None = None,
        solo_activos: bool = True,
        en_curso: bool = False,
        page: int = 1,
        usuario_sesion: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos"}, 403

        if en_curso:
            return {
                "ok": True,
                "items": ProveedorModel.listar_con_pedidos_en_curso(),
            }, 200

        data = ProveedorModel.listar_proveedores(
            search=search, solo_activos=solo_activos, page=page
        )
        return {"ok": True, **data}, 200

    @staticmethod
    def crear(
        payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {
                "ok": False,
                "error": "Sin permisos para registrar proveedores",
            }, 403

        nombre = (payload.get("nombre") or "").strip()
        rfc = (payload.get("rfc") or "").strip().upper()
        err = _validar(nombre, rfc, (payload.get("telefono") or "").strip(), (payload.get("email") or "").strip())
        if err:
            return err

        try:
            new_id = ProveedorModel.crear_proveedor(
                nombre=nombre,
                rfc=rfc,
                telefono=(payload.get("telefono") or "").strip() or None,
                email=(payload.get("email") or "").strip() or None,
                direccion=(payload.get("direccion") or "").strip() or None,
            )
            return {"ok": True, "id_proveedor": new_id}, 201
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    @staticmethod
    def actualizar(
        id_proveedor: int,
        payload: dict[str, Any],
        usuario_sesion: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para editar proveedores"}, 403

        actual = ProveedorModel.obtener_por_id(int(id_proveedor))
        if not actual:
            return {"ok": False, "error": "Proveedor no encontrado"}, 404

        nombre = (payload.get("nombre", actual["nombre"]) or "").strip()
        rfc = (payload.get("rfc", actual["rfc"]) or "").strip().upper()
        err = _validar(nombre, rfc, (payload.get("telefono", actual["telefono"]) or "").strip(), (payload.get("email", actual["email"]) or "").strip())
        if err and not (set(payload) == {"activo"}):
            return err

        try:
            ProveedorModel.actualizar_proveedor(
                id_proveedor=int(id_proveedor),
                nombre=nombre,
                rfc=rfc or None,
                telefono=(payload.get("telefono", actual["telefono"]) or "").strip()
                or None,
                email=(payload.get("email", actual["email"]) or "").strip() or None,
                direccion=(payload.get("direccion", actual["direccion"]) or "").strip()
                or None,
                # La baja se hace solo vía sp_desactivar_proveedor (RN-012); aquí solo se reactiva
                activo=1 if (actual["activo"] or payload.get("activo")) else 0,
            )
            return {
                "ok": True,
                "proveedor": ProveedorModel.obtener_por_id(int(id_proveedor)),
            }, 200
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    @staticmethod
    def desactivar(
        id_proveedor: int, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {
                "ok": False,
                "error": "Sin permisos para desactivar proveedores",
            }, 403

        try:
            res = ProveedorModel.desactivar_proveedor_sp(int(id_proveedor))
            return {"ok": True, "data": res}, 200
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)
