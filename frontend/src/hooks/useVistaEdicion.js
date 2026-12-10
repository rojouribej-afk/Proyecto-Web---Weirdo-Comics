import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Navegación Visualización ↔ Edición de las pantallas que agregan o editan datos.
 * La vista queda en la URL (?paso=formulario), así que "atrás" y los enlaces funcionan.
 *
 *   const vista = useVistaEdicion();          // antes del formulario (validar usa vista.editando)
 *   const f = useForm(...);
 *   const nav = vista.con(f, "campoFoco");    // acciones que dependen del formulario
 */
export function useVistaEdicion() {
  const [params, setParams] = useSearchParams();
  const paso = params.get("paso") === "formulario" ? "formulario" : "catalogo";
  const [editando, setEditando] = useState(null);
  const [pidiendoSalir, setPidiendoSalir] = useState(false);
  const panelRef = useRef(null);
  const primera = useRef(true);

  const irA = (clave) => setParams(clave === "catalogo" ? {} : { paso: clave });

  // Al cambiar de vista el foco va al panel para que se anuncie el cambio
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    panelRef.current?.focus({ preventScroll: true });
  }, [paso]);

  const con = (f, campoFoco) => {
    const nuevo = () => {
      if (!editando && !f.sucio) f.reset();
      irA("formulario");
    };
    const alCatalogo = () => {
      if (paso === "formulario" && f.sucio) return setPidiendoSalir(true);
      if (paso === "formulario") { f.reset(); setEditando(null); }
      irA("catalogo");
    };
    return {
      nuevo,
      /** Clic en un paso del stepper */
      ir: (clave) => (clave === "catalogo" ? alCatalogo() : nuevo()),
      editar: (id, valores) => {
        setEditando(id);
        f.reset(valores);
        irA("formulario");
        setTimeout(() => document.getElementById(campoFoco)?.focus({ preventScroll: true }), 50);
      },
      /** Después de guardar */
      terminar: () => { f.reset(); setEditando(null); irA("catalogo"); },
      cancelar: () => { f.cancelar(); setEditando(null); irA("catalogo"); },
      descartar: () => { setPidiendoSalir(false); f.reset(); setEditando(null); irA("catalogo"); },
    };
  };

  return { paso, editando, setEditando, pidiendoSalir, setPidiendoSalir, panelRef, irA, con };
}
