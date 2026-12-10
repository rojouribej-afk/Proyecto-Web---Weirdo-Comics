# models/venta_model.py
import json
from typing import Any
from models.base_model import BaseModel


class VentaModel(BaseModel):
    @classmethod
    def registrar_venta_sp(
        cls,
        id_usuario: int,
        forma_pago: str,
        monto_pagado: float,
        detalles: list[dict[str, Any]],
        pagos: list[dict[str, Any]] | None = None,
    ) -> list[dict[str, Any]]:
        return cls.call_procedure(
            "sp_registrar_venta",
            [
                id_usuario,
                forma_pago,
                float(monto_pagado),
                json.dumps(detalles, ensure_ascii=False),
                json.dumps(pagos or [], ensure_ascii=False),
            ],
        )

    @classmethod
    def listar_ventas(
        cls,
        page: int = 1,
        search: str | None = None,
        fecha_inicio: str | None = None,
        fecha_fin: str | None = None,
        id_usuario: int | None = None,
    ) -> dict[str, Any]:
        cond: list[str] = []
        params: list[Any] = []
        if search:
            cond.append("(v.folio LIKE %s OR u.nombre LIKE %s)")
            params += [f"%{search.strip()}%", f"%{search.strip()}%"]
        if fecha_inicio:
            cond.append("DATE(v.fecha) >= %s")
            params.append(fecha_inicio)
        if fecha_fin:
            cond.append("DATE(v.fecha) <= %s")
            params.append(fecha_fin)
        if id_usuario:
            cond.append("v.id_usuario = %s")
            params.append(id_usuario)
        where = f"WHERE {' AND '.join(cond)}" if cond else ""
        select_sql = f"""
            SELECT v.id_venta, v.folio, v.fecha, v.forma_pago,
                   v.subtotal, v.descuento, v.impuestos,
                   v.total, v.monto_pagado, ROUND(v.monto_pagado - v.total, 2) AS cambio,
                   u.nombre AS cajero,
                   (SELECT COALESCE(SUM(dv.cantidad), 0) FROM detalle_venta dv
                     WHERE dv.id_venta = v.id_venta) AS articulos
            FROM venta v
            INNER JOIN usuario u ON u.id_usuario = v.id_usuario
            {where}
            ORDER BY v.fecha DESC, v.id_venta DESC
        """
        count_sql = f"SELECT COUNT(*) AS total FROM venta v INNER JOIN usuario u ON u.id_usuario = v.id_usuario {where}"
        return cls.fetch_paginated(select_sql, count_sql, params, page=page)

    @classmethod
    def obtener_ticket_por_folio(cls, folio: str) -> list[dict[str, Any]]:
        return cls.fetch_all(
            """
            SELECT v.id_venta, v.folio, v.fecha, v.forma_pago, v.subtotal, v.descuento, v.impuestos,
                   v.total, v.monto_pagado, u.nombre AS cajero,
                   dv.id_producto, p.titulo, p.imagen_url, c.tipo AS tipo_categoria,
                   dv.cantidad, dv.precio_unitario, dv.subtotal AS subtotal_linea
            FROM venta v
            INNER JOIN usuario u ON u.id_usuario = v.id_usuario
            INNER JOIN detalle_venta dv ON dv.id_venta = v.id_venta
            INNER JOIN producto p ON p.id_producto = dv.id_producto
            INNER JOIN categoria c ON c.id_categoria = p.id_categoria
            WHERE v.folio = %s
            ORDER BY dv.id_detalle_venta ASC
            """,
            (folio,),
        )

    @classmethod
    def obtener_pagos_venta(cls, id_venta: int) -> list[dict[str, Any]]:
        return cls.fetch_all(
            "SELECT id_pago, id_venta, forma_pago, monto FROM pago_venta WHERE id_venta = %s ORDER BY id_pago ASC",
            (id_venta,),
        )
