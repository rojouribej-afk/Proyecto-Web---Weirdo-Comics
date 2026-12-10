# models/producto_model.py
from typing import Any
from models.base_model import BaseModel


class ProductoModel(BaseModel):
    @classmethod
    def listar_productos(
        cls,
        search: str | None = None,
        id_categoria: int | None = None,
        solo_activos: bool = True,
        page: int = 1,
    ) -> dict[str, Any]:
        conditions = []
        params: list[Any] = []

        if solo_activos:
            conditions.append("p.activo = 1")
        if id_categoria is not None:
            conditions.append("p.id_categoria = %s")
            params.append(id_categoria)
        if search:
            conditions.append("(p.titulo LIKE %s OR p.autor_marca LIKE %s OR p.isbn_codigo LIKE %s)")
            like = f"%{search.strip()}%"
            params.extend([like, like, like])

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        select_sql = f"""
            SELECT p.id_producto, p.id_categoria, c.nombre AS categoria, c.tipo AS tipo_categoria,
                   p.isbn_codigo, p.titulo, p.autor_marca, p.imagen_url, p.costo, p.precio, p.stock, p.stock_minimo, p.stock_maximo, p.activo
            FROM producto p
            INNER JOIN categoria c ON c.id_categoria = p.id_categoria
            {where_clause}
            ORDER BY p.id_producto DESC
        """
        count_sql = f"""
            SELECT COUNT(*) AS total
            FROM producto p
            INNER JOIN categoria c ON c.id_categoria = p.id_categoria
            {where_clause}
        """
        return cls.fetch_paginated(select_sql, count_sql, params, page=page)

    @classmethod
    def listar_categorias(cls) -> list[dict[str, Any]]:
        return cls.fetch_all(
            "SELECT id_categoria, nombre, tipo FROM categoria ORDER BY tipo, nombre"
        )

    @classmethod
    def obtener_por_id(cls, id_producto: int) -> dict[str, Any] | None:
        return cls.fetch_one(
            """
            SELECT p.id_producto, p.id_categoria, c.nombre AS categoria, c.tipo AS tipo_categoria,
                   p.isbn_codigo, p.titulo, p.autor_marca, p.imagen_url, p.costo, p.precio, p.stock, p.stock_minimo, p.stock_maximo, p.activo
            FROM producto p
            INNER JOIN categoria c ON c.id_categoria = p.id_categoria
            WHERE p.id_producto = %s
            LIMIT 1
            """,
            (id_producto,),
        )

    @classmethod
    def listar_stock_bajo(cls, page: int = 1) -> dict[str, Any]:
        select_sql = """
            SELECT p.id_producto, p.id_categoria, c.nombre AS categoria, c.tipo AS tipo_categoria,
                   p.isbn_codigo, p.titulo, p.autor_marca, p.imagen_url, p.costo, p.precio, p.stock, p.stock_minimo, p.stock_maximo, p.activo
            FROM producto p
            INNER JOIN categoria c ON c.id_categoria = p.id_categoria
            WHERE p.activo = 1 AND p.stock <= p.stock_minimo
            ORDER BY p.stock ASC, p.titulo ASC
        """
        count_sql = "SELECT COUNT(*) AS total FROM producto WHERE activo = 1 AND stock <= stock_minimo"
        return cls.fetch_paginated(select_sql, count_sql, (), page=page)

    @classmethod
    def obtener_kardex(
        cls, id_producto: int | None = None, page: int = 1
    ) -> dict[str, Any]:
        params: list[Any] = []
        where_sql = ""
        if id_producto is not None:
            where_sql = "WHERE mi.id_producto = %s"
            params.append(id_producto)

        select_sql = f"""
            SELECT mi.id_movimiento, mi.id_producto, p.titulo,
                   mi.id_usuario, u.nombre AS usuario,
                   mi.tipo, mi.cantidad, mi.motivo, mi.fecha
            FROM movimiento_inventario mi
            INNER JOIN producto p ON p.id_producto = mi.id_producto
            INNER JOIN usuario u ON u.id_usuario = mi.id_usuario
            {where_sql}
            ORDER BY mi.fecha DESC, mi.id_movimiento DESC
        """
        count_sql = (
            f"SELECT COUNT(*) AS total FROM movimiento_inventario mi {where_sql}"
        )
        return cls.fetch_paginated(select_sql, count_sql, params, page=page)

    @classmethod
    def crear_producto(
        cls,
        id_categoria: int,
        titulo: str,
        imagen_url: str | None,
        costo: float,
        precio: float,
        isbn_codigo: str | None = None,
        autor_marca: str | None = None,
        stock: int = 0,
        stock_minimo: int = 0,
        stock_maximo: int | None = None,
        activo: int = 1,
    ) -> int:
        return cls.execute(
            """
            INSERT INTO producto (id_categoria, isbn_codigo, titulo, autor_marca, imagen_url, costo, precio, stock, stock_minimo, stock_maximo, activo)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                id_categoria,
                isbn_codigo,
                titulo,
                autor_marca,
                imagen_url,
                costo,
                precio,
                stock,
                stock_minimo,
                stock_maximo,
                activo,
            ),
        )

    @classmethod
    def actualizar_producto(
        cls,
        id_producto: int,
        id_categoria: int,
        titulo: str,
        imagen_url: str | None,
        costo: float,
        precio: float,
        stock_minimo: int,
        activo: int,
        isbn_codigo: str | None = None,
        autor_marca: str | None = None,
        stock_maximo: int | None = None,
    ) -> int:
        return cls.execute(
            """
            UPDATE producto
            SET id_categoria = %s,
                isbn_codigo = %s,
                autor_marca = %s,
                titulo = %s,
                imagen_url = %s,
                costo = %s,
                precio = %s,
                stock_minimo = %s,
                stock_maximo = %s,
                activo = %s
            WHERE id_producto = %s
            """,
            (
                id_categoria,
                isbn_codigo,
                autor_marca,
                titulo,
                imagen_url,
                costo,
                precio,
                stock_minimo,
                stock_maximo,
                activo,
                id_producto,
            ),
        )

    @classmethod
    def desactivar_producto(cls, id_producto: int) -> int:
        return cls.execute(
            "UPDATE producto SET activo = 0 WHERE id_producto = %s", (id_producto,)
        )
