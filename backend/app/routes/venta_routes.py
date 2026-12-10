# routes/venta_routes.py
from flask import Blueprint, request, session
from controllers.venta_controller import VentaController

venta_bp = Blueprint("ventas", __name__)


@venta_bp.get("")
def listar_ventas():
    body, status = VentaController.listar(
        page=request.args.get("page", 1, type=int),
        search=request.args.get("search", type=str),
        fecha_inicio=request.args.get("fecha_inicio", type=str),
        fecha_fin=request.args.get("fecha_fin", type=str),
        usuario_sesion=session.get("user"),
    )
    return body, status


@venta_bp.get("/ticket/<string:folio>")
def obtener_ticket(folio: str):
    body, status = VentaController.ticket(folio=folio, usuario_sesion=session.get("user"))
    return body, status


@venta_bp.post("")
def crear_venta():
    payload = request.get_json(silent=True) or {}
    body, status = VentaController.crear(payload, usuario_sesion=session.get("user"))
    return body, status