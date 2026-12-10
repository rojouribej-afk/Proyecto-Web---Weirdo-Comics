import { Confirmar, Estado } from "./ui";

/**
 * Stepper vertical lateral. Cada paso es una vista; se puede ir a cualquiera.
 * pasos: [{ clave, titulo, detalle, extra? }]   actual: clave del paso activo
 */
export default function Pasos({ pasos, actual, onIr, etiqueta }) {
  return (
    <nav aria-label={etiqueta}>
      <ol className="pasos">
        {pasos.map((p, i) => (
          <li key={p.clave} className="paso" data-actual={p.clave === actual}>
            <button type="button" className="paso__boton" aria-current={p.clave === actual ? "step" : undefined} onClick={() => onIr(p.clave)}>
              <span className="paso__marca" aria-hidden="true">{i + 1}</span>
              <span className="paso__texto">
                <span className="paso__titulo">{p.titulo}</span>
                <span className="paso__detalle">{p.detalle}</span>
                {p.extra}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Stepper + panel de contenido. El foco pasa al panel al cambiar de vista. */
export function Vistas({ etiqueta, pasos, actual, onIr, panelRef, children }) {
  return (
    <div className="pasos-layout">
      <Pasos pasos={pasos} actual={actual} onIr={onIr} etiqueta={etiqueta} />
      <div className="panel" ref={panelRef} tabIndex={-1}>{children}</div>
    </div>
  );
}

/** Pasos estándar de las pantallas con alta/edición: Visualización → Nuevo / Edición. */
export function armarPasos({ detalleLista, nuevo, editando, detalleEdicion, sucio, tituloEdicion = "Edición" }) {
  return [
    { clave: "catalogo", titulo: "Visualización", detalle: detalleLista },
    {
      clave: "formulario",
      titulo: editando ? tituloEdicion : nuevo,
      detalle: editando ? detalleEdicion : "Datos a registrar",
      extra: sucio ? <Estado tono="aviso">Sin guardar</Estado> : null,
    },
  ];
}

/** Diálogo al salir de la edición con cambios sin guardar. */
export function DialogoSalida({ vista, nav, texto }) {
  return (
    <Confirmar
      abierto={vista.pidiendoSalir} titulo="¿Descartar los cambios?" confirmar="Descartar cambios" cancelar="Seguir editando"
      onCancelar={() => vista.setPidiendoSalir(false)} onConfirmar={nav.descartar}
    >
      <p>{texto}</p>
    </Confirmar>
  );
}
