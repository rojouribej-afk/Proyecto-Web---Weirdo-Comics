# models/proveedor_model.py
from typing import Any
from models.base_model import BaseModel


class ProveedorModel(BaseModel):
    @classmethod
    def listar_proveedores(
        cls, search: str | None = None, solo_activos: bool = True, page: int = 1
    ) -> dict[str, Any]:
        conditions = []
        params: list[Any] = []
        if solo_activos:
            conditions.append("activo = 1")
        if search:
            conditions.append("nombre LIKE %s")
            params.append(f"%{search.strip()}%")

        where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        select_sql = f"""
            SELECT id_proveedor, nombre, rfc, telefono, email, direccion, activo
            FROM proveedor
            {where_sql}
            ORDER BY nombre ASC
        """
        count_sql = f"SELECT COUNT(*) AS total FROM proveedor {where_sql}"
        return cls.fetch_paginated(select_sql, count_sql, params, page=page)

    @classmethod
    def obtener_por_id(cls, id_proveedor: int) -> dict[str, Any] | None:
        return cls.fetch_one(
            """
            SELECT id_proveedor, nombre, rfc, telefono, email, direccion, activo
            FROM proveedor
            WHERE id_proveedor = %s
            LIMIT 1
            """,
            (id_proveedor,),
        )

    @classmethod
    def listar_con_pedidos_en_curso(cls) -> list[dict[str, Any]]:
        return cls.fetch_all(
            """
            SELECT DISTINCT pr.id_proveedor, pr.nombre, pr.rfc, pr.telefono, pr.email, pr.direccion
            FROM proveedor pr
            INNER JOIN pedido pe ON pe.id_proveedor = pr.id_proveedor
            WHERE pe.estado IN ('Creado', 'Enviado')
            ORDER BY pr.nombre ASC
            """
        )

    @classmethod
    def crear_proveedor(
        cls,
        nombre: str,
        rfc: str | None = None,
        telefono: str | None = None,
        email: str | None = None,
        direccion: str | None = None,
        activo: int = 1,
    ) -> int:
        return cls.execute(
            """
            INSERT INTO proveedor (nombre, rfc, telefono, email, direccion, activo)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (nombre, rfc, telefono, email, direccion, activo),
        )

    @classmethod
    def actualizar_proveedor(
        cls,
        id_proveedor: int,
        nombre: str,
        rfc: str | None,
        telefono: str | None,
        email: str | None,
        direccion: str | None,
        activo: int,
    ) -> int:
        return cls.execute(
            """
            UPDATE proveedor
            SET nombre = %s, rfc = %s, telefono = %s, email = %s, direccion = %s, activo = %s
            WHERE id_proveedor = %s
            """,
            (nombre, rfc, telefono, email, direccion, activo, id_proveedor),
        )

    @classmethod
    def desactivar_proveedor_sp(cls, id_proveedor: int) -> list[dict[str, Any]]:
        return cls.call_procedure("sp_desactivar_proveedor", [id_proveedor])