# routes/pedido_routes.py
from flask import Blueprint, request, session
from controllers.pedido_controller import PedidoController

pedido_bp = Blueprint("pedidos", __name__)


@pedido_bp.get("")
def listar_pedidos():
    estado = request.args.get("estado", type=str)
    page = request.args.get("page", 1, type=int)
    body, status = PedidoController.listar(estado=estado, page=page, usuario_sesion=session.get("user"))
    return body, status


@pedido_bp.get("/<int:id_pedido>/detalle")
def detalle_pedido(id_pedido: int):
    body, status = PedidoController.detalle(id_pedido, usuario_sesion=session.get("user"))
    return body, status


@pedido_bp.post("/<int:id_pedido>/recibir")
def recibir_pedido(id_pedido: int):
    body, status = PedidoController.recibir(id_pedido, usuario_sesion=session.get("user"))
    return body, status

@pedido_bp.post("")
def crear_pedido():
    payload = request.get_json(silent=True) or {}
    return PedidoController.crear(payload, usuario_sesion=session.get("user"))


@pedido_bp.patch("/<int:id_pedido>/enviar")
def enviar_pedido(id_pedido: int):
    return PedidoController.marcar_enviado(id_pedido, usuario_sesion=session.get("user"))


@pedido_bp.get("/<int:id_pedido>/ticket")
def comprobante_pedido(id_pedido: int):
    return PedidoController.comprobante(id_pedido, usuario_sesion=session.get("user"))
