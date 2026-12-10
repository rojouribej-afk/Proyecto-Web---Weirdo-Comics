# app/routes/__init__.py
from flask import Flask
from app.routes.auth_routes import auth_bp
from app.routes.producto_routes import producto_bp
from app.routes.proveedor_routes import proveedor_bp
from app.routes.pedido_routes import pedido_bp
from app.routes.venta_routes import venta_bp
from app.routes.inventario_routes import inventario_bp
from app.routes.reporte_routes import reporte_bp

_BLUEPRINTS = [
    (auth_bp, "/auth"),
    (producto_bp, "/productos"),
    (proveedor_bp, "/proveedores"),
    (pedido_bp, "/pedidos"),
    (venta_bp, "/ventas"),
    (inventario_bp, "/inventario"),
    (reporte_bp, ""),
]


def register_routes(app: Flask, prefixes: tuple[str, ...] = ("/api/v1", "/api")) -> None:
    """Registra la API en /api/v1 (canónico, VITE_API_URL) y /api (alias de compatibilidad)."""
    for prefix in prefixes:
        tag = prefix.strip("/").replace("/", "_")
        for bp, sub in _BLUEPRINTS:
            app.register_blueprint(bp, url_prefix=f"{prefix}{sub}", name=f"{bp.name}_{tag}")


register_blueprints = register_routes
