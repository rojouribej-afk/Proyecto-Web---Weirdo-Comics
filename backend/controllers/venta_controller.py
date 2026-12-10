# controllers/venta_controller.py
from datetime import date
from typing import Any
import pymysql
from controllers._errors import mysql_error_response, validation_error
from models.venta_model import VentaModel

FORMAS_PAGO_VALIDAS = {"Efectivo", "Tarjeta", "Transferencia", "Mixto"}
FORMAS_SIMPLES = {"Efectivo", "Tarjeta", "Transferencia"}
ROLES_VENTAS = {"Administrador", "Cajero"}


def _fecha_ok(valor: str | None) -> bool:
    if not valor:
        return True
    try:
        date.fromisoformat(valor)
        return True
    except ValueError:
        return False


class VentaController:
    @staticmethod
    def _auth(usuario_sesion):
        if not usuario_sesion:
            return {"ok": False, "error": "No autenticado"}, 401
        if usuario_sesion.get("rol") not in ROLES_VENTAS:
            return {"ok": False, "error": "Ventas está disponible solo para Administrador y Cajero"}, 403
        return None

    @staticmethod
    def listar(
        page: int = 1,
        usuario_sesion: dict[str, Any] | None = None,
        search: str | None = None,
        fecha_inicio: str | None = None,
        fecha_fin: str | None = None,
    ) -> tuple[dict[str, Any], int]:
        err = VentaController._auth(usuario_sesion)
        if err:
            return err
        if not _fecha_ok(fecha_inicio) or not _fecha_ok(fecha_fin):
            return validation_error("fecha", "fecha_invalida", "Formato de fecha inválido (AAAA-MM-DD)")
        if fecha_inicio and fecha_fin and fecha_inicio > fecha_fin:
            return validation_error("fecha_inicio", "rango_invalido", "La fecha de inicio no puede ser posterior a la fecha fin")
        # El cajero solo ve sus propios tickets; el administrador ve todos
        solo_propios = usuario_sesion.get("rol") == "Cajero"
        data = VentaModel.listar_ventas(
            page=page, search=search, fecha_inicio=fecha_inicio, fecha_fin=fecha_fin,
            id_usuario=int(usuario_sesion["id_usuario"]) if solo_propios else None,
        )
        return {"ok": True, **data}, 200

    @staticmethod
    def ticket(folio: str, usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        err = VentaController._auth(usuario_sesion)
        if err:
            return err
        folio_limpio = (folio or "").strip().upper()
        if not folio_limpio:
            return {"ok": False, "error": "Folio de venta requerido"}, 400

        lineas = VentaModel.obtener_ticket_por_folio(folio_limpio)
        if not lineas:
            return {"ok": False, "error": f"No se encontró el ticket con folio {folio_limpio}"}, 404

        h = lineas[0]
        pagos = VentaModel.obtener_pagos_venta(h["id_venta"])
        total, pagado = float(h["total"]), float(h["monto_pagado"])
        encabezado = {
            "id_venta": h["id_venta"],
            "folio": h["folio"],
            "fecha": str(h["fecha"]),
            "forma_pago": h["forma_pago"],
            "subtotal": float(h["subtotal"]),
            "descuento": float(h["descuento"]),
            "impuestos": float(h["impuestos"]),
            "total": total,
            "monto_pagado": pagado,
            "cambio": round(pagado - total, 2),
            "cajero": h["cajero"],
        }
        items = [
            {
                "id_producto": r["id_producto"], "titulo": r["titulo"], "imagen_url": r["imagen_url"],
                "tipo_categoria": r["tipo_categoria"], "cantidad": r["cantidad"],
                "precio_unitario": float(r["precio_unitario"]), "subtotal": float(r["subtotal_linea"]),
            }
            for r in lineas
        ]
        return {"ok": True, "ticket": encabezado, "items": items, "pagos": [
            {**p, "monto": float(p["monto"])} for p in pagos]}, 200

    @staticmethod
    def crear(payload: dict[str, Any], usuario_sesion: dict[str, Any] | None = None) -> tuple[dict[str, Any], int]:
        err = VentaController._auth(usuario_sesion)
        if err:
            return err

        forma_pago = payload.get("forma_pago")
        if forma_pago not in FORMAS_PAGO_VALIDAS:
            return validation_error("forma_pago", "forma_pago_invalida", "Forma de pago inválida")

        detalles = payload.get("detalles") or []
        if not isinstance(detalles, list) or not detalles:
            return validation_error("detalles", "carrito_vacio", "La venta debe contener al menos un producto")
        try:
            detalles = [{"id_producto": int(d["id_producto"]), "cantidad": int(d["cantidad"])} for d in detalles]
        except (KeyError, TypeError, ValueError):
            return validation_error("detalles", "detalles_invalidos", "Cada línea requiere id_producto y cantidad enteros")
        if any(d["cantidad"] <= 0 for d in detalles):
            return validation_error("detalles", "cantidad_invalida", "La cantidad de cada producto debe ser mayor que 0")

        pagos: list[dict[str, Any]] = []
        if forma_pago == "Mixto":
            try:
                pagos = [{"forma_pago": p["forma_pago"], "monto": round(float(p["monto"]), 2)}
                         for p in (payload.get("pagos") or [])]
            except (KeyError, TypeError, ValueError):
                return validation_error("pagos", "pagos_invalidos", "Cada pago requiere forma_pago y monto numérico")
            if len(pagos) < 2 or len({p["forma_pago"] for p in pagos}) < 2:
                return validation_error("pagos", "pagos_insuficientes", "El pago Mixto requiere al menos dos formas de pago distintas")
            if any(p["forma_pago"] not in FORMAS_SIMPLES or p["monto"] <= 0 for p in pagos):
                return validation_error("pagos", "pagos_invalidos", "Forma de pago o monto inválido en el desglose")
            monto_pagado = round(sum(p["monto"] for p in pagos), 2)
        else:
            try:
                monto_pagado = round(float(payload["monto_pagado"]), 2)
            except (KeyError, TypeError, ValueError):
                return validation_error("monto_pagado", "monto_invalido", "El monto pagado es obligatorio y debe ser numérico")
            if monto_pagado <= 0:
                return validation_error("monto_pagado", "monto_invalido", "El monto pagado debe ser mayor que 0")

        try:
            resultado = VentaModel.registrar_venta_sp(
                id_usuario=int(usuario_sesion["id_usuario"]),
                forma_pago=forma_pago,
                monto_pagado=monto_pagado,
                detalles=detalles,
                pagos=pagos,
            )
            fila = resultado[0] if resultado else {}
            fila = {k: (float(v) if hasattr(v, "quantize") else v) for k, v in fila.items()}
            return {"ok": True, "data": resultado and [fila], "ticket": fila}, 201
        except pymysql.MySQLError as exc:
            return mysql_error_response(exc)
