# models/pedido_model.py
from typing import Any
from config.config import get_db_connection
from models.base_model import BaseModel


class PedidoModel(BaseModel):
    @classmethod
    def listar_pedidos(cls, estado: str | None = None, page: int = 1) -> dict[str, Any]:
        params: list[Any] = []
        where_sql = ""
        if estado:
            where_sql = "WHERE pe.estado = %s"
            params.append(estado)

        select_sql = f"""
            SELECT pe.id_pedido, pe.id_proveedor, pr.nombre AS proveedor,
                   pe.id_usuario, u.nombre AS usuario, pe.fecha, pe.estado,
                   pe.fecha_entrega_esperada, pe.fecha_recepcion,
                   COALESCE((SELECT SUM(dp.cantidad * dp.costo_unitario)
                             FROM detalle_pedido dp
                             WHERE dp.id_pedido = pe.id_pedido), 0) AS total_estimado
            FROM pedido pe
            INNER JOIN proveedor pr ON pr.id_proveedor = pe.id_proveedor
            INNER JOIN usuario u ON u.id_usuario = pe.id_usuario
            {where_sql}
            ORDER BY pe.fecha DESC, pe.id_pedido DESC
        """
        count_sql = f"SELECT COUNT(*) AS total FROM pedido pe {where_sql}"
        return cls.fetch_paginated(select_sql, count_sql, params, page=page)

    @classmethod
    def obtener_por_id(cls, id_pedido: int) -> dict[str, Any] | None:
        return cls.fetch_one(
            """
            SELECT pe.id_pedido, pe.id_proveedor, pr.nombre AS proveedor,
                   pe.id_usuario, u.nombre AS usuario, pe.fecha, pe.estado,
                   pe.fecha_entrega_esperada, pe.fecha_recepcion, pe.observaciones,
                   pr.rfc AS proveedor_rfc, pr.telefono AS proveedor_telefono
            FROM pedido pe
            INNER JOIN proveedor pr ON pr.id_proveedor = pe.id_proveedor
            INNER JOIN usuario u ON u.id_usuario = pe.id_usuario
            WHERE pe.id_pedido = %s
            LIMIT 1
            """,
            (id_pedido,),
        )

    @classmethod
    def obtener_detalle_pedido(cls, id_pedido: int) -> list[dict[str, Any]]:
        return cls.fetch_all(
            """
            SELECT dp.id_detalle_pedido, dp.id_pedido, dp.id_producto,
                   p.titulo, dp.cantidad, dp.costo_unitario,
                   (dp.cantidad * dp.costo_unitario) AS subtotal
            FROM detalle_pedido dp
            INNER JOIN producto p ON p.id_producto = dp.id_producto
            WHERE dp.id_pedido = %s
            ORDER BY dp.id_detalle_pedido ASC
            """,
            (id_pedido,),
        )

    @staticmethod
    def crear_pedido_con_detalle(
        id_proveedor: int, id_usuario: int, detalles: list[dict[str, Any]],
        fecha_entrega_esperada: str | None = None, observaciones: str | None = None,
    ) -> int:
        """Inserta pedido ('Creado') y sus líneas en detalle_pedido en una misma transacción."""
        conn = get_db_connection()
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id_proveedor, activo FROM proveedor WHERE id_proveedor = %s LIMIT 1",
                    (id_proveedor,),
                )
                prov = cur.fetchone()
                if not prov or not prov["activo"]:
                    raise ValueError("El proveedor no existe o está inactivo")

                cur.execute(
                    """
                    INSERT INTO pedido (id_proveedor, id_usuario, estado, fecha_entrega_esperada, observaciones)
                    VALUES (%s, %s, 'Creado', %s, %s)
                    """,
                    (id_proveedor, id_usuario, fecha_entrega_esperada, observaciones),
                )
                id_pedido = cur.lastrowid

                for item in detalles:
                    id_producto = int(item["id_producto"])
                    cantidad = int(item["cantidad"])
                    cur.execute(
                        "SELECT costo, activo FROM producto WHERE id_producto = %s", (id_producto,)
                    )
                    prod = cur.fetchone()
                    if not prod or not prod["activo"]:
                        raise ValueError(f"El producto {id_producto} no existe o está inactivo")
                    costo_unitario = float(item.get("costo_unitario", prod["costo"]))
                    if cantidad < 1 or costo_unitario <= 0:
                        raise ValueError("Cantidad debe ser >= 1 y el precio unitario > 0")

                    cur.execute(
                        """
                        INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
                        VALUES (%s, %s, %s, %s)
                        """,
                        (id_pedido, id_producto, cantidad, costo_unitario),
                    )
            conn.commit()
            return int(id_pedido)
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    @classmethod
    def comprobante_movimientos(cls, id_pedido: int) -> list[dict[str, Any]]:
        return cls.fetch_all(
            """
            SELECT m.id_movimiento, m.id_producto, p.titulo, m.tipo, m.cantidad, m.fecha
            FROM movimiento_inventario m
            INNER JOIN producto p ON p.id_producto = m.id_producto
            WHERE m.motivo = CONCAT('Recepción pedido #', %s)
            ORDER BY m.id_movimiento
            """,
            (id_pedido,),
        )

    @classmethod
    def actualizar_estado(cls, id_pedido: int, nuevo_estado: str) -> int:
        return cls.execute(
            "UPDATE pedido SET estado = %s WHERE id_pedido = %s",
            (nuevo_estado, id_pedido),
        )

    @classmethod
    def recibir_pedido_sp(cls, id_pedido: int, id_usuario: int) -> list[dict[str, Any]]:
        return cls.call_procedure("sp_recibir_pedido", [id_pedido, id_usuario])