import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Toast from "./Toast";

/**
 * Contexto global de notificaciones.
 *
 *   showToast(type, title?, message?, options?)
 *     type:    "loading" | "success" | "info" | "error"
 *     options: { action: { label, onClick }, duration: ms | null, persistent: boolean }
 *   hideToast()
 *
 * Tiempos (UI/UX: los avisos que se cierran solos deben dar tiempo de leer, pausarse
 * al pasar el cursor o enfocar con teclado, y poderse cerrar; los errores no se van solos):
 *   loading → sin cierre automático
 *   success → DURACION.success   (DURACION.conAccion si ofrece "Deshacer")
 *   info    → DURACION.info      (DURACION.conAccion si trae acción)
 *   error   → permanece hasta cerrarlo o hasta recibir otro estado
 */
export const DURACION = { success: 6000, info: 8000, conAccion: 10000 };

const PREDETERMINADOS = {
  loading: { title: "Procesando...", message: "Por favor espera" },
  success: { title: "Operación exitosa", message: "Los datos se guardaron correctamente" },
  info: { title: "Aviso", message: "Revisa la información antes de continuar" },
  error: { title: "Ocurrió un error", message: "No se pudo completar la operación" },
};

const ESTADO_INICIAL = {
  visible: false,
  type: "loading",
  title: "",
  message: "",
  action: null,
  duration: null,
  id: 0,
};

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(ESTADO_INICIAL);
  const temporizador = useRef(null);
  const restante = useRef(null);
  const inicio = useRef(0);

  const limpiar = useCallback(() => {
    clearTimeout(temporizador.current);
    temporizador.current = null;
  }, []);

  const programar = useCallback(
    (ms) => {
      limpiar();
      restante.current = ms;
      if (ms == null) return;
      inicio.current = Date.now();
      temporizador.current = setTimeout(() => {
        temporizador.current = null;
        setToast((t) => ({ ...t, visible: false }));
      }, ms);
    },
    [limpiar]
  );

  // Conserva tipo, título y mensaje para que la animación de salida no parpadee.
  const hideToast = useCallback(() => {
    limpiar();
    restante.current = null;
    setToast((t) => ({ ...t, visible: false }));
  }, [limpiar]);

  const showToast = useCallback(
    (type, title, message, options = {}) => {
      const base = PREDETERMINADOS[type] ?? PREDETERMINADOS.info;
      const { action = null, persistent = false } = options;
      // success/info se cierran solos; loading y error esperan (salvo que se indique `duration`)
      const porDefecto = type === "success" || type === "info" ? (action ? DURACION.conAccion : DURACION[type]) : null;
      const duration = persistent ? null : options.duration !== undefined ? options.duration : porDefecto;

      setToast((t) => ({
        visible: true,
        type,
        title: title ?? base.title,
        message: message ?? base.message,
        action,
        duration,
        id: t.id + 1,
      }));
      programar(duration);
    },
    [programar]
  );

  // Pausa mientras el cursor o el foco están sobre el aviso (WCAG 2.2.1).
  const pausar = useCallback(() => {
    if (!temporizador.current) return;
    limpiar();
    restante.current = Math.max(restante.current - (Date.now() - inicio.current), 1500);
  }, [limpiar]);

  const reanudar = useCallback(() => {
    if (restante.current != null && !temporizador.current) programar(restante.current);
  }, [programar]);

  useEffect(() => limpiar, [limpiar]);

  const valor = useMemo(() => ({ showToast, hideToast }), [showToast, hideToast]);

  return (
    <ToastContext.Provider value={valor}>
      {children}
      <Toast toast={toast} onClose={hideToast} onPause={pausar} onResume={reanudar} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast debe usarse dentro de un componente envuelto por ToastProvider");
  return ctx;
}
