# routes/reporte_routes.py
from datetime import date
from flask import Blueprint, Response, request, session
from controllers.reporte_controller import ReporteController

reporte_bp = Blueprint("reportes", __name__)


def _archivo(resultado, base: str):
    payload, status = resultado
    if status != 200:
        return payload, status
    contenido, mime, ext = payload
    return Response(
        contenido,
        mimetype=mime,
        headers={"Content-Disposition": f'attachment; filename="{base}_{date.today():%Y%m%d}.{ext}"'},
    )


@reporte_bp.get("/dashboard")
def dashboard():
    return ReporteController.dashboard(usuario_sesion=session.get("user"))


@reporte_bp.get("/reportes/resumen")
def resumen_reportes():
    return ReporteController.resumen_reportes(
        usuario_sesion=session.get("user"), args=request.args.to_dict(),
        page=request.args.get("page", 1, type=int))


@reporte_bp.get("/reportes/exportar")
def exportar_reporte():
    return _archivo(ReporteController.exportar_reporte(
        usuario_sesion=session.get("user"), args=request.args.to_dict()), "reporte_ventas")


@reporte_bp.get("/inventario/exportar")
def exportar_inventario():
    return _archivo(ReporteController.exportar_inventario(
        usuario_sesion=session.get("user"), args=request.args.to_dict()), "inventario")
