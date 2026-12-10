# controllers/reporte_controller.py
from datetime import date
from typing import Any
from controllers._errors import validation_error
from controllers._export import build_export
from models.reporte_model import ReporteModel


def _num(valor, nombre):
    if valor in (None, ""):
        return None
    try:
        return int(valor)
    except (TypeError, ValueError):
        raise ValueError(nombre)


TIPOS = {"ventas", "inventario", "proveedores", "pedidos"}


def _tabla(tipo, fi, ff, cat=None, prod=None):
    """Devuelve (titulo, headers, rows) para cada tipo de reporte (CP-17)."""
    if tipo == "ventas":
        filas = ReporteModel.detalle_completo(fi, ff, cat, prod)
        return ("Reporte de ventas",
                ["Fecha", "Folio", "Producto", "Categoría", "Cantidad", "Precio unitario", "Importe"],
                [[r["fecha"], r["folio"], r["producto"], r["categoria"], r["cantidad"],
                  r["precio_unitario"], r["importe"]] for r in filas])
    if tipo == "inventario":
        filas = ReporteModel.inventario_completo()
        return ("Reporte de inventario",
                ["ID", "ISBN/Código", "Título", "Autor/Marca", "Categoría", "Costo", "Precio",
                 "Stock", "Stock mínimo", "Stock máximo", "Estado"],
                [[r["id_producto"], r["isbn_codigo"], r["titulo"], r["autor_marca"], r["categoria"],
                  r["costo"], r["precio"], r["stock"], r["stock_minimo"], r["stock_maximo"],
                  r["estado_stock"]] for r in filas])
    if tipo == "proveedores":
        filas = ReporteModel.proveedores_reporte(fi, ff)
        return ("Reporte de proveedores",
                ["ID", "Proveedor", "RFC/CNT", "Teléfono", "Email", "Estado", "Pedidos", "Total pedidos"],
                [[r["id_proveedor"], r["nombre"], r["rfc"], r["telefono"], r["email"], r["estado"],
                  r["pedidos"], r["total_pedidos"]] for r in filas])
    filas = ReporteModel.pedidos_reporte(fi, ff)
    return ("Reporte de pedidos",
            ["Folio", "Fecha", "Proveedor", "Estado", "Entrega esperada", "Recepción", "Unidades", "Total"],
            [[r["folio"], r["fecha"], r["proveedor"], r["estado"], r["fecha_entrega_esperada"],
              r["fecha_recepcion"], r["unidades"], r["total"]] for r in filas])


class ReporteController:
    @staticmethod
    def _es_admin(usuario_sesion):
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") != "Administrador":
            return {"ok": False, "error": "Esta sección está restringida al rol Administrador"}, 403
        return None

    @staticmethod
    def _filtros(args: dict[str, Any]):
        """Valida rango de fechas (CP-16 / RN-015). Devuelve (filtros, error)."""
        fi = (args.get("fecha_inicio") or "").strip() or None
        ff = (args.get("fecha_fin") or "").strip() or None
        try:
            for f in (fi, ff):
                if f:
                    date.fromisoformat(f)
            cat = _num(args.get("id_categoria"), "id_categoria")
            prod = _num(args.get("id_producto"), "id_producto")
        except ValueError:
            return None, validation_error("filtros", "filtros_invalidos", "Filtros con formato inválido")
        if fi and ff and fi > ff:
            return None, validation_error("fecha_inicio", "rango_invalido",
                                          "La fecha de inicio no puede ser posterior a la fecha fin")
        return (fi, ff, cat, prod), None

    @staticmethod
    def dashboard(usuario_sesion: dict[str, Any] | None = None):
        err = ReporteController._es_admin(usuario_sesion)
        if err:
            return err
        return {
            "ok": True,
            "indicadores": ReporteModel.indicadores_dashboard(),
            "ventas_30_dias": ReporteModel.ventas_ultimos_dias(30),
            "ultimas_ventas": ReporteModel.ultimas_ventas(limit=5),
        }, 200

    @staticmethod
    def resumen_reportes(usuario_sesion=None, args: dict[str, Any] | None = None, page: int = 1):
        err = ReporteController._es_admin(usuario_sesion)
        if err:
            return err
        f, err = ReporteController._filtros(args or {})
        if err:
            return err
        fi, ff, cat, prod = f
        tipo = ((args or {}).get("tipo") or "ventas").lower()
        if tipo not in TIPOS:
            return validation_error("tipo", "tipo_invalido", "Tipo de reporte inválido (ventas, inventario, proveedores, pedidos)")
        if tipo != "ventas":
            titulo, headers, rows = _tabla(tipo, fi, ff)
            return {"ok": True, "tipo": tipo, "titulo": titulo, "headers": headers,
                    "rows": [[(str(c) if hasattr(c, "isoformat") else (float(c) if hasattr(c, "quantize") else c))
                              for c in r] for r in rows], "total": len(rows)}, 200
        return {
            "ok": True,
            "tipo": "ventas",
            "kpis": ReporteModel.kpis(fi, ff, cat, prod),
            "por_dia": ReporteModel.ventas_por_dia(fi, ff, cat, prod),
            "por_forma_pago": ReporteModel.ventas_por_forma_pago(fi, ff),
            "por_categoria": ReporteModel.ventas_por_categoria(fi, ff, cat, prod),
            "top_productos": ReporteModel.top_productos(fi, ff, cat, prod),
            **ReporteModel.detalle(fi, ff, cat, prod, page=page),
        }, 200

    @staticmethod
    def exportar_reporte(usuario_sesion=None, args: dict[str, Any] | None = None):
        err = ReporteController._es_admin(usuario_sesion)
        if err:
            return err
        formato = (args or {}).get("formato", "csv").lower()
        if formato not in {"csv", "xls"}:
            return validation_error("formato", "formato_invalido", "Formato inválido (csv o xls)")
        f, err = ReporteController._filtros(args or {})
        if err:
            return err
        fi, ff, cat, prod = f
        tipo = ((args or {}).get("tipo") or "ventas").lower()
        if tipo not in TIPOS:
            return validation_error("tipo", "tipo_invalido", "Tipo de reporte inválido")
        titulo, headers, rows = _tabla(tipo, fi, ff, cat, prod)
        sub = f"Rango: {fi or 'inicio'} a {ff or 'hoy'}"
        return build_export(formato, titulo, headers, rows, sub), 200

    @staticmethod
    def exportar_inventario(usuario_sesion=None, args: dict[str, Any] | None = None):
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para exportar inventario"}, 403
        formato = (args or {}).get("formato", "csv").lower()
        if formato not in {"csv", "xls"}:
            return validation_error("formato", "formato_invalido", "Formato inválido (csv o xls)")
        _, headers, rows = _tabla("inventario", None, None)
        return build_export(formato, "Inventario", headers, rows), 200
