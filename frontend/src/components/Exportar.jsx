import { useEffect, useId, useRef } from "react";
import { FileDown, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { fechaHora } from "../utils/format";

/** Botones de exportación (r3): CSV, XLS y vista previa de PDF. */
export function BotonesExportar({ alExportar, alPdf, deshabilitado }) {
  return (
    <div className="grupo-export" role="group" aria-label="Exportar">
      <button type="button" className="btn btn-secundario" disabled={deshabilitado} onClick={() => alExportar("csv")}>
        <FileDown size={16} aria-hidden="true" /> Exportar CSV
      </button>
      <button type="button" className="btn btn-secundario" disabled={deshabilitado} onClick={() => alExportar("xls")}>
        <FileSpreadsheet size={16} aria-hidden="true" /> Exportar XLS
      </button>
      <button type="button" className="btn btn-secundario" disabled={deshabilitado} onClick={alPdf}>
        <FileText size={16} aria-hidden="true" /> Vista previa PDF
      </button>
    </div>
  );
}

/**
 * Vista previa de PDF con la identidad de Weirdo Comics. "Imprimir / Guardar PDF" abre el
 * diálogo del navegador (solo se imprime esta vista).
 * columnas: [{ etiqueta, num? }]   filas: arreglo de arreglos de texto
 */
export function VistaPreviaPDF({ abierto, titulo, subtitulo, columnas, filas, resumen, onCerrar }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog ref={ref} className="dialogo dialogo--ancho" aria-labelledby={`${id}-t`} onCancel={(e) => { e.preventDefault(); onCerrar(); }}>
      {abierto && (
        <>
          <div className="pdf-acciones no-imprimir">
            <button type="button" className="btn btn-primario" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Imprimir / Guardar PDF</button>
            <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cerrar vista previa</button>
          </div>
          <article className="pdf-vista imprimible">
            <header className="pdf-vista__cab">
              <strong>WEIRDO COMICS</strong>
              <span>Sistema de Gestión</span>
            </header>
            <h2 id={`${id}-t`}>{titulo}</h2>
            <p className="nota">{subtitulo} · Generado {fechaHora(new Date().toISOString())}</p>
            {resumen && <p><strong>{resumen}</strong></p>}
            <table>
              <thead><tr>{columnas.map((c) => <th key={c.etiqueta} scope="col" className={c.num ? "num" : undefined}>{c.etiqueta}</th>)}</tr></thead>
              <tbody>
                {filas.length === 0 && <tr><td colSpan={columnas.length}>Sin datos para mostrar.</td></tr>}
                {filas.slice(0, 500).map((f, i) => (
                  <tr key={i}>{f.map((c, j) => <td key={j} className={columnas[j]?.num ? "num" : undefined}>{c}</td>)}</tr>
                ))}
              </tbody>
            </table>
            {filas.length > 500 && <p className="nota">Se muestran las primeras 500 filas; exporta a XLS o CSV para ver todas.</p>}
          </article>
        </>
      )}
    </dialog>
  );
}
