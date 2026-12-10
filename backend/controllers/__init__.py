# controllers/__init__.py
from controllers.auth_controller import AuthController
from controllers.inventario_controller import InventarioController
from controllers.pedido_controller import PedidoController
from controllers.producto_controller import ProductoController
from controllers.proveedor_controller import ProveedorController
from controllers.reporte_controller import ReporteController
from controllers.venta_controller import VentaController

__all__ = [
    "AuthController",
    "InventarioController",
    "PedidoController",
    "ProductoController",
    "ProveedorController",
    "ReporteController",
    "VentaController",
]