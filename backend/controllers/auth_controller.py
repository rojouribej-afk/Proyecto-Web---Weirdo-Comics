# controllers/auth_controller.py
from typing import Any
import pymysql
from controllers._errors import mysql_error_response, validation_error
from controllers._errors import mysql_error_response, validation_error
from models.auth_model import AuthModel

try:
    import bcrypt
except ImportError:  # Fallback opcional si aún no se instala bcrypt en el venv
    bcrypt = None


def _verificar_password(password_plano: str, password_hash: str) -> bool:
    """Solo bcrypt ($2a$/$2b$/$2y$)."""
    if not password_plano or not password_hash or bcrypt is None:
        return False
    if not password_hash.startswith(("$2a$", "$2b$", "$2y$")):
        return False
    try:
        return bcrypt.checkpw(password_plano.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def _hash(password: str) -> str:
    if bcrypt is None:
        raise RuntimeError("bcrypt no está instalado")
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def _clave_valida(password: str) -> bool:
    return len(password) >= 8 and any(c.isdigit() for c in password) and any(c.isalpha() for c in password)


class AuthController:
    @staticmethod
    def login(payload: dict[str, Any], session_obj: dict[str, Any]) -> tuple[dict[str, Any], int]:
        email = (payload.get("email") or "").strip().lower()
        password = payload.get("password") or ""

        if not email or not password:
            return {"ok": False, "error": "Debes ingresar correo y contraseña"}, 400

        usuario = AuthModel.obtener_por_email(email)
        if not usuario or not _verificar_password(password, usuario.get("password_hash", "")):
            return {"ok": False, "error": "Credenciales inválidas"}, 401

        if not usuario.get("activo"):
            return {"ok": False, "error": "El usuario se encuentra inactivo"}, 403

        datos_sesion = {
            "id_usuario": usuario["id_usuario"],
            "id_rol": usuario["id_rol"],
            "rol": usuario["rol"],
            "nombre": usuario["nombre"],
            "email": usuario["email"],
            "requiere_cambio_clave": int(usuario.get("requiere_cambio_clave") or 0),
        }
        session_obj["user"] = datos_sesion
        session_obj.permanent = True
        return {"ok": True, "user": datos_sesion}, 200

    @staticmethod
    def logout(session_obj: dict[str, Any]) -> tuple[dict[str, Any], int]:
        session_obj.pop("user", None)
        return {"ok": True, "message": "Sesión cerrada correctamente"}, 200

    @staticmethod
    def usuario_actual(usuario_sesion: dict[str, Any] | None) -> tuple[dict[str, Any], int]:
        if not usuario_sesion or "id_usuario" not in usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        return {"ok": True, "user": usuario_sesion}, 200

    @staticmethod
    def listar_usuarios(page: int = 1, usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") != "Administrador":
            return {"ok": False, "error": "Acceso restringido a Administrador"}, 403

        data = AuthModel.listar_usuarios(page=page)
        return {"ok": True, **data}, 200

    @staticmethod
    def desactivar_usuario(id_usuario: int, usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") != "Administrador":
            return {"ok": False, "error": "Acceso restringido a Administrador"}, 403
        if int(usuario_sesion.get("id_usuario", 0)) == int(id_usuario):
            return {"ok": False, "error": "No puedes desactivar tu propio usuario"}, 400

        try:
            res = AuthModel.desactivar_usuario_sp(int(id_usuario))
            return {"ok": True, "data": res}, 200
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    # ---- Gestión de usuarios (solo Administrador) ----
    @staticmethod
    def _solo_admin(usuario_sesion):
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") != "Administrador":
            return {"ok": False, "error": "Acceso restringido a Administrador"}, 403
        return None

    @staticmethod
    def roles(usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        err = AuthController._solo_admin(usuario_sesion)
        return err or ({"ok": True, "items": AuthModel.listar_roles()}, 200)

    @staticmethod
    def crear_usuario(payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        err = AuthController._solo_admin(usuario_sesion)
        if err:
            return err
        nombre = (payload.get("nombre") or "").strip()
        email = (payload.get("email") or "").strip().lower()
        password = payload.get("password") or ""
        try:
            id_rol = int(payload.get("id_rol"))
        except (TypeError, ValueError):
            return validation_error("id_rol", "rol_requerido", "Selecciona un rol")
        if not nombre:
            return validation_error("nombre", "nombre_requerido", "El nombre es obligatorio")
        if "@" not in email or "." not in email.split("@")[-1]:
            return validation_error("email", "email_invalido", "Correo electrónico inválido")
        if not _clave_valida(password):
            return validation_error("password", "clave_debil", "La contraseña temporal debe tener 8+ caracteres con letras y números")
        try:
            new_id = AuthModel.crear_usuario(id_rol, nombre, email, _hash(password), 1, 1)
            return {"ok": True, "id_usuario": new_id}, 201
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    @staticmethod
    def actualizar_usuario(id_usuario: int, payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        err = AuthController._solo_admin(usuario_sesion)
        if err:
            return err
        actual = AuthModel.obtener_por_id(int(id_usuario))
        if not actual:
            return {"ok": False, "error": "Usuario no encontrado"}, 404
        nombre = (payload.get("nombre", actual["nombre"]) or "").strip()
        if not nombre:
            return validation_error("nombre", "nombre_requerido", "El nombre es obligatorio")
        try:
            id_rol = int(payload.get("id_rol", actual["id_rol"]))
        except (TypeError, ValueError):
            return validation_error("id_rol", "rol_requerido", "Rol inválido")
        # La baja pasa por sp_desactivar_usuario (último admin); aquí solo se reactiva / edita
        activo = 1 if (actual["activo"] or payload.get("activo")) else 0
        es_admin_actual = actual["rol"] == "Administrador"
        roles = {r["id_rol"]: r["nombre"] for r in AuthModel.listar_roles()}
        if id_rol not in roles:
            return validation_error("id_rol", "rol_requerido", "Rol inválido")
        if es_admin_actual and roles[id_rol] != "Administrador" and AuthModel.contar_admins_activos() <= 1:
            return validation_error("id_rol", "ultimo_admin", "No se puede cambiar el rol del último administrador activo")
        try:
            AuthModel.actualizar_usuario(int(id_usuario), id_rol, nombre, activo)
            return {"ok": True, "usuario": AuthModel.obtener_por_id(int(id_usuario))}, 200
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    @staticmethod
    def cambiar_clave(payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None, session_obj=None) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        actual_pw = payload.get("password_actual") or ""
        nueva = payload.get("password_nueva") or ""
        usuario = AuthModel.obtener_por_email(usuario_sesion["email"])
        if not usuario or not _verificar_password(actual_pw, usuario["password_hash"]):
            return validation_error("password_actual", "clave_incorrecta", "La contraseña actual es incorrecta")
        if not _clave_valida(nueva):
            return validation_error("password_nueva", "clave_debil", "La nueva contraseña debe tener 8+ caracteres con letras y números")
        AuthModel.actualizar_password(int(usuario["id_usuario"]), _hash(nueva))
        if session_obj is not None and "user" in session_obj:
            session_obj["user"] = {**session_obj["user"], "requiere_cambio_clave": 0}
        return {"ok": True, "message": "Contraseña actualizada"}, 200
