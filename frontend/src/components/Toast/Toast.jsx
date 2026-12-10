import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle, Info, LoaderCircle, X, XCircle } from "lucide-react";
import "./Toast.css";

const ICONOS = { loading: LoaderCircle, success: CheckCircle, info: Info, error: XCircle };

function Tarjeta({ toast, onClose, onPause, onResume, reducir }) {
  const Icono = ICONOS[toast.type] ?? Info;
  const desplazamiento = reducir ? 0 : -12;

  const ejecutarAccion = () => {
    onClose(); // primero cierra: la acción puede mostrar otro aviso (p. ej. "Cambio deshecho")
    toast.action.onClick();
  };

  return (
    <motion.div
      className={`toast toast--${toast.type}`}
      initial={{ opacity: 0, y: desplazamiento }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: desplazamiento }}
      transition={{ duration: reducir ? 0 : 0.2 }}
      onMouseEnter={onPause}
      onMouseLeave={onResume}
      onFocus={onPause}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) onResume();
      }}
    >
      <span className="toast__icono" aria-hidden="true">
        <Icono size={20} className={toast.type === "loading" ? "toast__spinner" : undefined} />
      </span>

      <div className="toast__cuerpo">
        <p className="toast__titulo">{toast.title}</p>
        {toast.message && <p className="toast__mensaje">{toast.message}</p>}
        {toast.action && (
          <button type="button" className="toast__accion" onClick={ejecutarAccion}>
            {toast.action.label}
          </button>
        )}
      </div>

      {toast.type !== "loading" && (
        <button type="button" className="toast__cerrar" onClick={onClose} aria-label="Cerrar notificación">
          <X size={16} aria-hidden="true" />
        </button>
      )}

      {toast.duration != null && (
        <span className="toast__barra" style={{ animationDuration: `${toast.duration}ms` }} aria-hidden="true" />
      )}
    </motion.div>
  );
}

/**
 * Notificación global. Se dibuja en document.body mediante createPortal.
 * Las dos regiones en vivo existen siempre (antes del texto) para que los lectores
 * de pantalla anuncien el mensaje: "polite" para estado y éxito, "assertive" para errores.
 */
export default function Toast({ toast, onClose, onPause, onResume }) {
  const reducir = useReducedMotion();
  const esError = toast.type === "error";
  const propiedades = { toast, onClose, onPause, onResume, reducir };

  return createPortal(
    <div className="toast-viewport">
      <div role="status" aria-live="polite" aria-atomic="true">
        <AnimatePresence>
          {toast.visible && !esError && <Tarjeta key={toast.id} {...propiedades} />}
        </AnimatePresence>
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true">
        <AnimatePresence>
          {toast.visible && esError && <Tarjeta key={toast.id} {...propiedades} />}
        </AnimatePresence>
      </div>
    </div>,
    document.body
  );
}
