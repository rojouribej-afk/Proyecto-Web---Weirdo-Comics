# routes/proveedor_routes.py
from flask import Blueprint, request, session
from controllers.proveedor_controller import ProveedorController

proveedor_bp = Blueprint("proveedores", __name__)


@proveedor_bp.get("")
def listar_proveedores():
    solo_activos = request.args.get("solo_activos", "true").lower() != "false"
    en_curso = request.args.get("en_curso", "false").lower() == "true"
    page = request.args.get("page", 1, type=int)
    body, status = ProveedorController.listar(
        solo_activos=solo_activos,
        en_curso=en_curso,
        page=page,
        usuario_sesion=session.get("user"),
    )
    return body, status


@proveedor_bp.post("")
def crear_proveedor():
    payload = request.get_json(silent=True) or {}
    body, status = ProveedorController.crear(payload, usuario_sesion=session.get("user"))
    return body, status


@proveedor_bp.patch("/<int:id_proveedor>/desactivar")
def desactivar_proveedor(id_proveedor: int):
    body, status = ProveedorController.desactivar(id_proveedor, usuario_sesion=session.get("user"))
    return body, status

@proveedor_bp.put("/<int:id_proveedor>")
def actualizar_proveedor(id_proveedor: int):
    payload = request.get_json(silent=True) or {}
    return ProveedorController.actualizar(id_proveedor, payload, usuario_sesion=session.get("user"))
