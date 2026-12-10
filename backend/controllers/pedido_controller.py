# controllers/pedido_controller.py
from datetime import date, datetime
from typing import Any
import pymysql
from controllers._errors import mysql_error_response, validation_error
from models.pedido_model import PedidoModel

ROLES_PEDIDOS = {"Administrador", "Encargado de Almacén"}


class PedidoController:
    @staticmethod
    def listar(
        estado: str | None = None,
        page: int = 1,
        usuario_sesion: dict[str, Any] | None = None,
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in ROLES_PEDIDOS:
            return {"ok": False, "error": "Sin permisos"}, 403
        return {"ok": True, **PedidoModel.listar_pedidos(estado=estado, page=page)}, 200

    @staticmethod
    def detalle(
        id_pedido: int, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in ROLES_PEDIDOS:
            return {"ok": False, "error": "Sin permisos"}, 403
        pedido = PedidoModel.obtener_por_id(int(id_pedido))
        if not pedido:
            return {"ok": False, "error": "Pedido no encontrado"}, 404
        items = PedidoModel.obtener_detalle_pedido(int(id_pedido))
        return {"ok": True, "pedido": pedido, "items": items}, 200

    @staticmethod
    def comprobante(
        id_pedido: int, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        """Comprobante de compra (pedido) con datos reales de BD y movimientos de kardex si fue recibido."""
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in ROLES_PEDIDOS:
            return {"ok": False, "error": "Sin permisos"}, 403
        pedido = PedidoModel.obtener_por_id(int(id_pedido))
        if not pedido:
            return {"ok": False, "error": "Pedido no encontrado"}, 404
        items = PedidoModel.obtener_detalle_pedido(int(id_pedido))
        total = round(sum(float(i["subtotal"]) for i in items), 2)
        movs = PedidoModel.comprobante_movimientos(int(id_pedido)) if pedido["estado"] == "Recibido" else []
        return {"ok": True, "comprobante": {
            "folio": f"PED-{int(id_pedido):04d}", "pedido": pedido, "items": items,
            "total": total, "movimientos": movs}}, 200

    @staticmethod
    def crear(
        payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para crear pedidos"}, 403

        detalles = payload.get("detalles") or []
        if not isinstance(detalles, list) or len(detalles) == 0:
            return {
                "ok": False,
                "error": "El pedido debe incluir al menos un producto",
            }, 400

        # Une líneas repetidas del mismo producto
        agrupado: dict[int, dict[str, Any]] = {}
        try:
            for d in detalles:
                pid = int(d["id_producto"])
                if pid in agrupado:
                    agrupado[pid]["cantidad"] = int(agrupado[pid]["cantidad"]) + int(d["cantidad"])
                else:
                    agrupado[pid] = {**d, "id_producto": pid, "cantidad": int(d["cantidad"])}
        except (KeyError, TypeError, ValueError):
            return validation_error("detalles", "datos_invalidos", "Cada línea requiere id_producto y cantidad")
        detalles = list(agrupado.values())

        fecha_ent = payload.get("fecha_entrega_esperada") or None
        if fecha_ent:
            try:
                f = datetime.strptime(str(fecha_ent)[:10], "%Y-%m-%d").date()
            except ValueError:
                return validation_error("fecha_entrega_esperada", "fecha_invalida", "Fecha de entrega inválida")
            if f < date.today():
                return validation_error("fecha_entrega_esperada", "fecha_pasada", "La fecha de entrega no puede ser anterior a hoy")
            fecha_ent = f.isoformat()
        obs = (payload.get("observaciones") or "").strip()[:200] or None
        for d in detalles:
            if int(d["cantidad"]) < 1:
                return validation_error("cantidad", "cantidad_invalida", "La cantidad debe ser mayor o igual a 1")
            if d.get("costo_unitario") not in (None, "") and float(d["costo_unitario"]) <= 0:
                return validation_error("costo_unitario", "precio_invalido", "El precio unitario debe ser mayor a 0")
        if not payload.get("id_proveedor"):
            return validation_error("id_proveedor", "proveedor_requerido", "Seleccione un proveedor")
        try:
            id_proveedor = int(payload["id_proveedor"])
            new_id = PedidoModel.crear_pedido_con_detalle(
                id_proveedor=id_proveedor,
                id_usuario=int(usuario_sesion["id_usuario"]),
                detalles=detalles,
                fecha_entrega_esperada=fecha_ent, observaciones=obs,
            )
            return {"ok": True, "id_pedido": new_id}, 201
        except KeyError:
            return validation_error("id_proveedor", "datos_invalidos", "id_proveedor y detalles son obligatorios")
        except (TypeError, ValueError) as exc:
            return validation_error("detalles", "datos_invalidos", str(exc))
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)

    @staticmethod
    def marcar_enviado(
        id_pedido: int, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para actualizar pedidos"}, 403

        pedido = PedidoModel.obtener_por_id(int(id_pedido))
        if not pedido:
            return {"ok": False, "error": "Pedido no encontrado"}, 404
        if pedido["estado"] != "Creado":
            return validation_error("estado", "estado_invalido", "Solo un pedido en estado 'Creado' puede pasar a 'Enviado'")

        PedidoModel.actualizar_estado(int(id_pedido), "Enviado")
        return {"ok": True, "id_pedido": int(id_pedido), "estado": "Enviado"}, 200

    @staticmethod
    def recibir(
        id_pedido: int, usuario_sesion: dict[str, Any] | None = None
    ) -> tuple[dict[str, Any], int]:
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in {"Administrador", "Encargado de Almacén"}:
            return {"ok": False, "error": "Sin permisos para recibir pedidos"}, 403

        try:
            res = PedidoModel.recibir_pedido_sp(
                int(id_pedido), int(usuario_sesion["id_usuario"])
            )
            return {"ok": True, "data": res}, 200
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)
