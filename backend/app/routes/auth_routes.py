# routes/auth_routes.py
from flask import Blueprint, request, session
from controllers.auth_controller import AuthController

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/login")
def login():
    payload = request.get_json(silent=True) or {}
    body, status = AuthController.login(payload, session)
    return body, status


@auth_bp.post("/logout")
def logout():
    body, status = AuthController.logout(session)
    return body, status


@auth_bp.get("/me")
def me():
    body, status = AuthController.usuario_actual(session.get("user"))
    return body, status


@auth_bp.get("/usuarios")
def listar_usuarios():
    page = request.args.get("page", 1, type=int)
    body, status = AuthController.listar_usuarios(page=page, usuario_sesion=session.get("user"))
    return body, status


@auth_bp.patch("/usuarios/<int:id_usuario>/desactivar")
def desactivar_usuario(id_usuario: int):
    body, status = AuthController.desactivar_usuario(id_usuario, usuario_sesion=session.get("user"))
    return body, status


@auth_bp.get("/roles")
def roles():
    return AuthController.roles(usuario_sesion=session.get("user"))


@auth_bp.post("/usuarios")
def crear_usuario():
    return AuthController.crear_usuario(request.get_json(silent=True) or {}, usuario_sesion=session.get("user"))


@auth_bp.put("/usuarios/<int:id_usuario>")
def actualizar_usuario(id_usuario: int):
    return AuthController.actualizar_usuario(id_usuario, request.get_json(silent=True) or {}, usuario_sesion=session.get("user"))


@auth_bp.post("/cambiar-clave")
def cambiar_clave():
    return AuthController.cambiar_clave(request.get_json(silent=True) or {}, usuario_sesion=session.get("user"), session_obj=session)
