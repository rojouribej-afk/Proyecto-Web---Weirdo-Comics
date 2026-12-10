import { useCallback } from "react";
import { useToast } from "../components/Toast/toastContext";
import { esperar } from "../utils/format";

/**
 * Operación asíncrona con el flujo del Toast:
 *   loading al empezar → success solo cuando terminó bien → error si falla.
 *
 *   const r = await accion({
 *     cargando: ["Guardando producto…", "Por favor espera"],
 *     exito: (resultado) => ({ titulo, mensaje, opciones }),
 *     error: (err) => ({ titulo, mensaje, opciones }),
 *   }, () => store.crearProducto(valores));
 */
export function useAccion() {
  const { showToast } = useToast();
  return useCallback(
    async ({ cargando, exito, error }, fn) => {
      showToast("loading", cargando?.[0], cargando?.[1]);
      try {
        await esperar();
        const valor = await fn();
        const e = typeof exito === "function" ? exito(valor) : exito;
        showToast("success", e?.titulo, e?.mensaje, e?.opciones);
        return { ok: true, valor };
      } catch (err) {
        const e = (typeof error === "function" ? error(err) : error) ?? {};
        showToast("error", e.titulo, e.mensaje ?? err.message, e.opciones);
        return { ok: false, error: err };
      }
    },
    [showToast]
  );
}
