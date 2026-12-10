# routes/producto_routes.py
from flask import Blueprint, request, session
from controllers.producto_controller import ProductoController

producto_bp = Blueprint("productos", __name__)


def _u():
    return session.get("user")


@producto_bp.get("")
def listar_productos():
    body, status = ProductoController.listar(
        search=request.args.get("search", type=str),
        id_categoria=request.args.get("id_categoria", type=int),
        solo_activos=request.args.get("solo_activos", "true").lower() != "false",
        page=request.args.get("page", 1, type=int),
        usuario_sesion=_u(),
    )
    return body, status


@producto_bp.get("/categorias")
def categorias():
    return ProductoController.categorias(usuario_sesion=_u())


@producto_bp.get("/stock-bajo")
def stock_bajo():
    return ProductoController.stock_bajo(page=request.args.get("page", 1, type=int), usuario_sesion=_u())


@producto_bp.get("/kardex")
def kardex():
    return ProductoController.kardex(
        id_producto=request.args.get("id_producto", type=int),
        page=request.args.get("page", 1, type=int),
        usuario_sesion=_u(),
    )


@producto_bp.get("/<int:id_producto>")
def detalle_producto(id_producto: int):
    return ProductoController.detalle(id_producto, usuario_sesion=_u())


@producto_bp.post("")
def crear_producto():
    return ProductoController.crear(request.get_json(silent=True) or {}, usuario_sesion=_u())


@producto_bp.put("/<int:id_producto>")
def actualizar_producto(id_producto: int):
    return ProductoController.actualizar(id_producto, request.get_json(silent=True) or {}, usuario_sesion=_u())


@producto_bp.patch("/<int:id_producto>/desactivar")
def desactivar_producto(id_producto: int):
    return ProductoController.desactivar(id_producto, usuario_sesion=_u())
