# models/reporte_model.py
from typing import Any
from models.base_model import BaseModel


def _filtros(fecha_inicio, fecha_fin, id_categoria, id_producto):
    cond, params = [], []
    if fecha_inicio:
        cond.append("DATE(v.fecha) >= %s"); params.append(fecha_inicio)
    if fecha_fin:
        cond.append("DATE(v.fecha) <= %s"); params.append(fecha_fin)
    if id_categoria:
        cond.append("p.id_categoria = %s"); params.append(id_categoria)
    if id_producto:
        cond.append("p.id_producto = %s"); params.append(id_producto)
    return (f"WHERE {' AND '.join(cond)}" if cond else ""), params


_FROM_DETALLE = """
    FROM detalle_venta dv
    INNER JOIN venta v ON v.id_venta = dv.id_venta
    INNER JOIN producto p ON p.id_producto = dv.id_producto
    INNER JOIN categoria c ON c.id_categoria = p.id_categoria
"""


class ReporteModel(BaseModel):
    # ---------- Dashboard ----------
    @classmethod
    def indicadores_dashboard(cls) -> dict[str, Any]:
        return cls.fetch_one(
            """
            SELECT
                (SELECT COUNT(*) FROM producto WHERE activo = 1) AS productos_activos,
                (SELECT COALESCE(SUM(stock), 0) FROM producto WHERE activo = 1) AS stock_total,
                (SELECT COUNT(*) FROM producto WHERE activo = 1 AND stock <= stock_minimo) AS stock_bajo,
                (SELECT COUNT(*) FROM pedido WHERE estado IN ('Creado', 'Enviado')) AS pedidos_en_curso,
                (SELECT COALESCE(SUM(total), 0) FROM venta WHERE DATE(fecha) = CURDATE()) AS ventas_hoy
            """
        ) or {}

    @classmethod
    def ventas_ultimos_dias(cls, dias: int = 30) -> list[dict[str, Any]]:
        return cls.fetch_all(
            """
            SELECT DATE(fecha) AS dia, COUNT(*) AS tickets, COALESCE(SUM(total), 0) AS total
            FROM venta
            WHERE fecha >= DATE_SUB(CURDATE(), INTERVAL %s DAY)
            GROUP BY DATE(fecha)
            ORDER BY dia ASC
            """,
            (int(dias) - 1,),
        )

    @classmethod
    def ultimas_ventas(cls, limit: int = 5) -> list[dict[str, Any]]:
        return cls.fetch_all(
            """
            SELECT v.folio, v.fecha, v.forma_pago, v.total, u.nombre AS cajero
            FROM venta v INNER JOIN usuario u ON u.id_usuario = v.id_usuario
            ORDER BY v.fecha DESC, v.id_venta DESC LIMIT %s
            """,
            (int(limit),),
        )

    # ---------- Reportes (solo Administrador) ----------
    @classmethod
    def kpis(cls, fi, ff, cat, prod) -> dict[str, Any]:
        where, params = _filtros(fi, ff, cat, prod)
        return cls.fetch_one(
            f"""
            SELECT COUNT(DISTINCT v.id_venta) AS tickets,
                   COALESCE(SUM(dv.cantidad), 0) AS unidades,
                   COALESCE(SUM(dv.subtotal), 0) AS importe
            {_FROM_DETALLE} {where}
            """,
            params,
        ) or {}

    @classmethod
    def detalle(cls, fi, ff, cat, prod, page: int = 1) -> dict[str, Any]:
        where, params = _filtros(fi, ff, cat, prod)
        select_sql = f"""
            SELECT v.fecha, v.folio, p.titulo AS producto, c.nombre AS categoria,
                   dv.cantidad, dv.precio_unitario, dv.subtotal AS importe
            {_FROM_DETALLE} {where}
            ORDER BY v.fecha DESC, v.id_venta DESC, dv.id_detalle_venta ASC
        """
        count_sql = f"SELECT COUNT(*) AS total {_FROM_DETALLE} {where}"
        return cls.fetch_paginated(select_sql, count_sql, params, page=page)

    @classmethod
    def detalle_completo(cls, fi, ff, cat, prod) -> list[dict[str, Any]]:
        where, params = _filtros(fi, ff, cat, prod)
        return cls.fetch_all(
            f"""
            SELECT v.fecha, v.folio, p.titulo AS producto, c.nombre AS categoria,
                   dv.cantidad, dv.precio_unitario, dv.subtotal AS importe
            {_FROM_DETALLE} {where}
            ORDER BY v.fecha DESC, v.id_venta DESC, dv.id_detalle_venta ASC
            """,
            params,
        )

    @classmethod
    def ventas_por_dia(cls, fi, ff, cat, prod) -> list[dict[str, Any]]:
        where, params = _filtros(fi, ff, cat, prod)
        return cls.fetch_all(
            f"""
            SELECT DATE(v.fecha) AS dia, COUNT(DISTINCT v.id_venta) AS tickets, SUM(dv.subtotal) AS importe
            {_FROM_DETALLE} {where}
            GROUP BY DATE(v.fecha) ORDER BY dia ASC
            """,
            params,
        )

    @classmethod
    def top_productos(cls, fi, ff, cat, prod, limit: int = 10) -> list[dict[str, Any]]:
        where, params = _filtros(fi, ff, cat, prod)
        return cls.fetch_all(
            f"""
            SELECT p.id_producto, p.titulo AS producto, c.nombre AS categoria,
                   SUM(dv.cantidad) AS unidades, SUM(dv.subtotal) AS importe
            {_FROM_DETALLE} {where}
            GROUP BY p.id_producto, p.titulo, c.nombre
            ORDER BY unidades DESC, importe DESC LIMIT %s
            """,
            [*params, int(limit)],
        )

    @classmethod
    def ventas_por_forma_pago(cls, fi, ff) -> list[dict[str, Any]]:
        cond, params = [], []
        if fi:
            cond.append("DATE(fecha) >= %s"); params.append(fi)
        if ff:
            cond.append("DATE(fecha) <= %s"); params.append(ff)
        where = f"WHERE {' AND '.join(cond)}" if cond else ""
        return cls.fetch_all(
            f"""
            SELECT forma_pago, COUNT(*) AS cantidad_ventas, COALESCE(SUM(total), 0) AS monto_total
            FROM venta {where} GROUP BY forma_pago ORDER BY monto_total DESC
            """,
            params,
        )

    @classmethod
    def ventas_por_categoria(cls, fi, ff, cat, prod) -> list[dict[str, Any]]:
        where, params = _filtros(fi, ff, cat, prod)
        return cls.fetch_all(
            f"""
            SELECT c.id_categoria, c.nombre AS categoria, c.tipo,
                   COALESCE(SUM(dv.cantidad), 0) AS unidades_vendidas,
                   COALESCE(SUM(dv.subtotal), 0) AS ingresos
            {_FROM_DETALLE} {where}
            GROUP BY c.id_categoria, c.nombre, c.tipo ORDER BY ingresos DESC
            """,
            params,
        )

    # ---------- Inventario (export) ----------
    @classmethod
    def inventario_completo(cls) -> list[dict[str, Any]]:
        return cls.fetch_all(
            """
            SELECT p.id_producto, p.isbn_codigo, p.titulo, p.autor_marca, c.nombre AS categoria,
                   p.costo, p.precio, p.stock, p.stock_minimo, p.stock_maximo,
                   CASE WHEN p.stock = 0 THEN 'Agotado'
                        WHEN p.stock <= p.stock_minimo THEN 'Crítico'
                        WHEN p.stock_maximo IS NOT NULL AND p.stock > p.stock_maximo THEN 'Excedido'
                        ELSE 'Normal' END AS estado_stock,
                   p.activo
            FROM producto p INNER JOIN categoria c ON c.id_categoria = p.id_categoria
            WHERE p.activo = 1 ORDER BY p.titulo ASC
            """
        )

    # ---------- Reportes tabulares por tipo (Proveedores / Pedidos) ----------
    @classmethod
    def proveedores_reporte(cls, fi, ff) -> list[dict[str, Any]]:
        cond, params = [], []
        if fi:
            cond.append("DATE(pe.fecha) >= %s"); params.append(fi)
        if ff:
            cond.append("DATE(pe.fecha) <= %s"); params.append(ff)
        extra = (" AND " + " AND ".join(cond)) if cond else ""
        return cls.fetch_all(
            f"""
            SELECT pr.id_proveedor, pr.nombre, pr.rfc, pr.telefono, pr.email,
                   IF(pr.activo = 1, 'Activo', 'Inactivo') AS estado,
                   COUNT(DISTINCT pe.id_pedido) AS pedidos,
                   COALESCE(SUM(dp.cantidad * dp.costo_unitario), 0) AS total_pedidos
            FROM proveedor pr
            LEFT JOIN pedido pe ON pe.id_proveedor = pr.id_proveedor {extra}
            LEFT JOIN detalle_pedido dp ON dp.id_pedido = pe.id_pedido
            GROUP BY pr.id_proveedor, pr.nombre, pr.rfc, pr.telefono, pr.email, pr.activo
            ORDER BY pr.nombre ASC
            """,
            params,
        )

    @classmethod
    def pedidos_reporte(cls, fi, ff) -> list[dict[str, Any]]:
        cond, params = [], []
        if fi:
            cond.append("DATE(pe.fecha) >= %s"); params.append(fi)
        if ff:
            cond.append("DATE(pe.fecha) <= %s"); params.append(ff)
        where = f"WHERE {' AND '.join(cond)}" if cond else ""
        return cls.fetch_all(
            f"""
            SELECT CONCAT('PED-', LPAD(pe.id_pedido, 4, '0')) AS folio, pe.fecha,
                   pr.nombre AS proveedor, pe.estado, pe.fecha_entrega_esperada, pe.fecha_recepcion,
                   COALESCE(SUM(dp.cantidad), 0) AS unidades,
                   COALESCE(SUM(dp.cantidad * dp.costo_unitario), 0) AS total
            FROM pedido pe
            INNER JOIN proveedor pr ON pr.id_proveedor = pe.id_proveedor
            LEFT JOIN detalle_pedido dp ON dp.id_pedido = pe.id_pedido
            {where}
            GROUP BY pe.id_pedido, pe.fecha, pr.nombre, pe.estado, pe.fecha_entrega_esperada, pe.fecha_recepcion
            ORDER BY pe.fecha DESC, pe.id_pedido DESC
            """,
            params,
        )
