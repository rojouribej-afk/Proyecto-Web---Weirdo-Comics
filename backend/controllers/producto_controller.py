# controllers/producto_controller.py
from typing import Any
import pymysql
from controllers._errors import mysql_error_response, validation_error
from models.producto_model import ProductoModel


def _url_valida(url: str | None) -> bool:
    return url is None or (url.lower().startswith(("http://", "https://")) and len(url) <= 500)


class ProductoController:
    @staticmethod
    def listar(
        search: str | None = None,
        id_categoria: int | None = None,
        solo_activos: bool = True,
        page: int = 1,
        usuario_sesion: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        data = ProductoModel.listar_productos(
            search=search,
            id_categoria=id_categoria,
            solo_activos=solo_activos,
            page=page,
        )
        return {"ok": True, **data}, 200

    @staticmethod
    def categorias(
        usuario_sesion: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        return {"ok": True, "items": ProductoModel.listar_categorias()}, 200

    @staticmethod
    def detalle(
        id_producto: int, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        prod = ProductoModel.obtener_por_id(int(id_producto))
        if not prod:
            return {"ok": False, "error": "Producto no encontrado"}, 404
        return {"ok": True, "producto": prod}, 200

    @staticmethod
    def stock_bajo(
        page: int = 1, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos"}, 403
        return {"ok": True, **ProductoModel.listar_stock_bajo(page=page)}, 200

    @staticmethod
    def kardex(
        id_producto: int | None = None,
        page: int = 1,
        usuario_sesion: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos"}, 403
        return {
            "ok": True,
            **ProductoModel.obtener_kardex(id_producto=id_producto, page=page),
        }, 200

    @staticmethod
    def crear(
        payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para crear productos"}, 403

        try:
            id_categoria = int(payload["id_categoria"])
            isbn_codigo = (payload.get("isbn_codigo") or "").strip() or None
            autor_marca = (payload.get("autor_marca") or "").strip() or None
            titulo = (payload.get("titulo") or "").strip()
            imagen_url = (payload.get("imagen_url") or "").strip() or None
            costo = float(payload["costo"])
            precio = float(payload["precio"])
            stock = int(payload.get("stock", 0))
            stock_minimo = int(payload.get("stock_minimo", 0))
            stock_maximo = int(payload["stock_maximo"]) if payload.get("stock_maximo") not in (None, "") else None
        except (KeyError, TypeError, ValueError):
            return validation_error("producto", "datos_invalidos",
                                    "Datos de producto incompletos o con formato inválido")

        if not titulo:
            return validation_error("titulo", "titulo_requerido", "El título es obligatorio")
        if precio <= costo:
            return validation_error("precio", "precio_invalido", "El precio debe ser mayor que el costo")
        if stock < 0 or stock_minimo < 0:
            return validation_error("stock", "stock_invalido", "El stock y stock mínimo no pueden ser negativos")
        if stock_maximo is not None and stock_maximo < stock_minimo:
            return validation_error("stock_maximo", "stock_invalido", "El stock máximo no puede ser menor al mínimo")
        if not _url_valida(imagen_url):
            return validation_error("imagen_url", "imagen_url_invalida", "La URL de imagen debe iniciar con http:// o https://")

        try:
            new_id = ProductoModel.crear_producto(
                id_categoria=id_categoria,
                titulo=titulo,
                imagen_url=imagen_url,
                isbn_codigo=isbn_codigo,
                autor_marca=autor_marca,
                costo=costo,
                precio=precio,
                stock=stock,
                stock_minimo=stock_minimo,
                stock_maximo=stock_maximo,
            )
            return {"ok": True, "id_producto": new_id}, 201
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    @staticmethod
    def actualizar(
        id_producto: int,
        payload: dict[str, Any],
        usuario_sesion: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para editar productos"}, 403

        actual = ProductoModel.obtener_por_id(int(id_producto))
        if not actual:
            return {"ok": False, "error": "Producto no encontrado"}, 404

        try:
            id_categoria = int(payload.get("id_categoria", actual["id_categoria"]))
            isbn_codigo = (payload.get("isbn_codigo", actual["isbn_codigo"]) or "").strip() or None
            autor_marca = (payload.get("autor_marca", actual["autor_marca"]) or "").strip() or None
            titulo = (payload.get("titulo", actual["titulo"]) or "").strip()
            imagen_url = (
                payload.get("imagen_url", actual["imagen_url"]) or ""
            ).strip() or None
            costo = float(payload.get("costo", actual["costo"]))
            precio = float(payload.get("precio", actual["precio"]))
            stock_minimo = int(payload.get("stock_minimo", actual["stock_minimo"]))
            _mx = payload.get("stock_maximo", actual["stock_maximo"])
            stock_maximo = int(_mx) if _mx not in (None, "") else None
            activo = int(payload.get("activo", actual["activo"]))
        except (TypeError, ValueError):
            return validation_error("producto", "datos_invalidos", "Formato inválido en los datos del producto")

        if not titulo:
            return validation_error("titulo", "titulo_requerido", "El título es obligatorio")
        if precio <= costo:
            return validation_error("precio", "precio_invalido", "El precio debe ser mayor que el costo")
        if stock_minimo < 0:
            return validation_error("stock_minimo", "stock_invalido", "El stock mínimo no puede ser negativo")
        if stock_maximo is not None and stock_maximo < stock_minimo:
            return validation_error("stock_maximo", "stock_invalido", "El stock máximo no puede ser menor al mínimo")
        if not _url_valida(imagen_url):
            return validation_error("imagen_url", "imagen_url_invalida", "La URL de imagen debe iniciar con http:// o https://")

        try:
            ProductoModel.actualizar_producto(
                id_producto=int(id_producto),
                id_categoria=id_categoria,
                titulo=titulo,
                imagen_url=imagen_url,
                isbn_codigo=isbn_codigo,
                autor_marca=autor_marca,
                costo=costo,
                precio=precio,
                stock_minimo=stock_minimo,
                stock_maximo=stock_maximo,
                activo=1 if activo else 0,
            )
            return {
                "ok": True,
                "producto": ProductoModel.obtener_por_id(int(id_producto)),
            }, 200
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    @staticmethod
    def desactivar(
        id_producto: int, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para desactivar productos"}, 403

        affected = ProductoModel.desactivar_producto(int(id_producto))
        if not affected:
            return {"ok": False, "error": "Producto no encontrado"}, 404
        return {"ok": True, "id_producto": int(id_producto), "activo": 0}, 200
