# models/auth_model.py
from typing import Any
from models.base_model import BaseModel


class AuthModel(BaseModel):
    @classmethod
    def obtener_por_email(cls, email: str) -> dict[str, Any] | None:
        return cls.fetch_one(
            """
            SELECT u.id_usuario, u.id_rol, r.nombre AS rol,
                   u.nombre, u.email, u.password_hash, u.activo, u.requiere_cambio_clave
            FROM usuario u
            INNER JOIN rol r ON r.id_rol = u.id_rol
            WHERE u.email = %s
            LIMIT 1
            """,
            (email,),
        )

    @classmethod
    def obtener_por_id(cls, id_usuario: int) -> dict[str, Any] | None:
        return cls.fetch_one(
            """
            SELECT u.id_usuario, u.id_rol, r.nombre AS rol,
                   u.nombre, u.email, u.activo, u.requiere_cambio_clave
            FROM usuario u
            INNER JOIN rol r ON r.id_rol = u.id_rol
            WHERE u.id_usuario = %s
            LIMIT 1
            """,
            (id_usuario,),
        )

    @classmethod
    def listar_usuarios(cls, page: int = 1) -> dict[str, Any]:
        select_sql = """
            SELECT u.id_usuario, u.id_rol, r.nombre AS rol,
                   u.nombre, u.email, u.activo, u.requiere_cambio_clave
            FROM usuario u
            INNER JOIN rol r ON r.id_rol = u.id_rol
            ORDER BY u.id_usuario ASC
        """
        count_sql = "SELECT COUNT(*) AS total FROM usuario"
        return cls.fetch_paginated(select_sql, count_sql, (), page=page)

    @classmethod
    def listar_roles(cls) -> list[dict[str, Any]]:
        return cls.fetch_all("SELECT id_rol, nombre FROM rol ORDER BY id_rol")

    @classmethod
    def crear_usuario(
        cls, id_rol: int, nombre: str, email: str, password_hash: str, activo: int = 1,
        requiere_cambio_clave: int = 1,
    ) -> int:
        return cls.execute(
            """
            INSERT INTO usuario (id_rol, nombre, email, password_hash, activo, requiere_cambio_clave)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (id_rol, nombre, email, password_hash, activo, requiere_cambio_clave),
        )

    @classmethod
    def actualizar_usuario(cls, id_usuario: int, id_rol: int, nombre: str, activo: int) -> int:
        return cls.execute(
            "UPDATE usuario SET id_rol = %s, nombre = %s, activo = %s WHERE id_usuario = %s",
            (id_rol, nombre, activo, id_usuario),
        )

    @classmethod
    def actualizar_password(cls, id_usuario: int, password_hash: str) -> int:
        return cls.execute(
            "UPDATE usuario SET password_hash = %s, requiere_cambio_clave = 0 WHERE id_usuario = %s",
            (password_hash, id_usuario),
        )

    @classmethod
    def contar_admins_activos(cls) -> int:
        row = cls.fetch_one(
            "SELECT COUNT(*) AS n FROM usuario u INNER JOIN rol r ON r.id_rol = u.id_rol "
            "WHERE r.nombre = 'Administrador' AND u.activo = 1"
        )
        return int(row["n"]) if row else 0

    @classmethod
    def desactivar_usuario_sp(cls, id_usuario: int) -> list[dict[str, Any]]:
        return cls.call_procedure("sp_desactivar_usuario", [id_usuario])