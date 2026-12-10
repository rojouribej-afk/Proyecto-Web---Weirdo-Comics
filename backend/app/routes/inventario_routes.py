# routes/inventario_routes.py
from flask import Blueprint, request, session
from controllers.inventario_controller import InventarioController

inventario_bp = Blueprint("inventario", __name__)


@inventario_bp.post("/ajustes")
def ajustar_inventario():
    payload = request.get_json(silent=True) or {}
    body, status = InventarioController.ajustar(payload, usuario_sesion=session.get("user"))
    return body, status 