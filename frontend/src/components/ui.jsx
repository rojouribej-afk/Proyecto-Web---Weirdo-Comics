import { Fragment, useEffect, useId, useRef, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, TriangleAlert, X } from "lucide-react";

/* ───────── Formularios ───────── */

/** Campo con etiqueta visible, ayuda y error unidos por aria-describedby. */
export function Campo({ f, name, label, opcional, ayuda, aviso, as: Tag = "input", className = "", children, ...resto }) {
  const error = f.visibles[name];
  const ids = { ayuda: `${name}-ayuda`, error: `${name}-error`, aviso: `${name}-aviso` };
  const describe = [ayuda && ids.ayuda, error && ids.error, aviso && !error && ids.aviso].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`campo ${className}`}>
      <label htmlFor={name}>
        {label}
        {opcional && <span className="opcional"> (opcional)</span>}
      </label>
      <Tag
        id={name}
        name={name}
        value={f.valores[name] ?? ""}
        onChange={f.cambiar}
        onBlur={f.tocar}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describe}
        {...resto}
      >
        {children}
      </Tag>
      {ayuda && <p id={ids.ayuda} className="campo__ayuda">{ayuda}</p>}
      {error && (
        <p id={ids.error} className="campo__error">
          <AlertCircle size={14} aria-hidden="true" /> <span>{error}</span>
        </p>
      )}
      {aviso && !error && (
        <p id={ids.aviso} className="campo__aviso">
          <TriangleAlert size={14} aria-hidden="true" /> <span>{aviso}</span>
        </p>
      )}
    </div>
  );
}

/** Resumen de errores al enviar: enlaces a los campos; el foco llega aquí. */
export function ResumenErrores({ f }) {
  const lista = Object.entries(f.visibles);
  if (!f.enviado || !lista.length) return null;
  return (
    <div className="resumen-errores" ref={f.resumenRef} tabIndex={-1} role="group" aria-labelledby="resumen-titulo">
      <p id="resumen-titulo">
        {lista.length === 1 ? "Hay 1 dato por corregir" : `Hay ${lista.length} datos por corregir`}
      </p>
      <ul>
        {lista.map(([campo, mensaje]) => (
          <li key={campo}>
            <button type="button" className="enlace" onClick={() => document.getElementById(campo)?.focus()}>
              {mensaje}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}


/* ───────── Búsqueda ───────── */

/** Buscador con filtrado al escribir; el botón (opcional) solo confirma con Enter o clic. */
export function Buscador({ id = "buscar", etiqueta, placeholder, valor, onCambio, boton, tonoBoton = "primario", children }) {
  return (
    <form className="buscador" role="search" onSubmit={(e) => e.preventDefault()}>
      <div className="buscador__campo">
        <label htmlFor={id} className="sr-only">{etiqueta}</label>
        <input id={id} type="search" placeholder={placeholder} value={valor} onChange={(e) => onCambio(e.target.value)} autoComplete="off" />
      </div>
      {boton && <button type="submit" className={`btn btn-${tonoBoton}`}>{boton}</button>}
      {children}
    </form>
  );
}

/** Filtro activo como etiqueta que se puede quitar. */
export function FiltroActivo({ children, etiquetaQuitar, onQuitar }) {
  return (
    <span className="filtro-activo">
      {children}
      <button type="button" aria-label={etiquetaQuitar} onClick={onQuitar}><X size={14} aria-hidden="true" /></button>
    </span>
  );
}

/* ───────── Estados y vacíos ───────── */

const TONOS = { ok: "estado--ok", aviso: "estado--aviso", peligro: "estado--peligro", info: "estado--info", neutro: "estado--neutro" };

/** Etiqueta de estado: siempre con texto; el color solo refuerza. */
export function Estado({ tono = "neutro", children }) {
  return <span className={`estado ${TONOS[tono]}`}>{children}</span>;
}

export function Vacio({ titulo, children, accion }) {
  return (
    <div className="vacio">
      <p className="vacio__titulo">{titulo}</p>
      {children && <p>{children}</p>}
      {accion}
    </div>
  );
}

/** "X de Y" visible; anuncia el cambio de resultados sin mover el foco. */
export function Conteo({ mostrados, total, singular, plural }) {
  const nombre = total === 1 ? singular : plural;
  return (
    <p className="conteo" role="status" aria-live="polite">
      {mostrados === total ? `${total} ${nombre}` : `${mostrados} de ${total} ${nombre}`}
    </p>
  );
}

/* ───────── Tabla con paginación ───────── */

export const POR_PAGINA = 50;

/** Números de página a mostrar: primera, última y las cercanas a la actual (con "…"). */
function ventanaPaginas(actual, total) {
  const set = new Set([1, total, actual - 1, actual, actual + 1].filter((n) => n >= 1 && n <= total));
  const lista = [...set].sort((a, b) => a - b);
  const salida = [];
  lista.forEach((n, i) => {
    if (i && n - lista[i - 1] > 1) salida.push("…" + n);
    salida.push(n);
  });
  return salida;
}

export function Paginacion({ pagina, paginas, total, desde, hasta, nombre, onIr }) {
  if (paginas <= 1) return null;
  return (
    <nav className="paginacion" aria-label={`Paginación de ${nombre}`}>
      <p className="paginacion__info" role="status" aria-live="polite">
        Mostrando {desde}–{hasta} de {total} {nombre} · Página {pagina} de {paginas}
      </p>
      <ul className="paginacion__lista">
        <li>
          <button type="button" className="btn btn-sm btn-secundario" disabled={pagina === 1} onClick={() => onIr(pagina - 1)}>
            <ChevronLeft size={14} aria-hidden="true" /> Anterior
          </button>
        </li>
        {ventanaPaginas(pagina, paginas).map((n) =>
          typeof n === "string" ? (
            <li key={n} aria-hidden="true" className="paginacion__puntos">…</li>
          ) : (
            <li key={n}>
              <button type="button" className={`btn btn-sm ${n === pagina ? "btn-primario" : "btn-secundario"}`} aria-label={`Página ${n}`} aria-current={n === pagina ? "page" : undefined} onClick={() => onIr(n)}>
                {n}
              </button>
            </li>
          )
        )}
        <li>
          <button type="button" className="btn btn-sm btn-secundario" disabled={pagina === paginas} onClick={() => onIr(pagina + 1)}>
            Siguiente <ChevronRight size={14} aria-hidden="true" />
          </button>
        </li>
      </ul>
    </nav>
  );
}

/**
 * columnas: [{ clave, etiqueta, render?(fila), prioridad?: "sec" | "ter", num?, nowrap? }]
 * prioridad "sec" se oculta bajo 1024 px y "ter" bajo 640 px (nunca scroll horizontal).
 * Pagina de 50 en 50; `clavePagina` cambia cuando cambia el filtro y vuelve a la página 1.
 */
export function Tabla({ columnas, filas, clave = "id", titulo, vacio, filaExtra, pie, nombre = "registros", clavePagina = "", porPagina = POR_PAGINA }) {
  const [pagina, setPagina] = useState(1);
  const envoltura = useRef(null);
  useEffect(() => setPagina(1), [clavePagina]);

  const paginas = Math.max(1, Math.ceil(filas.length / porPagina));
  const actual = Math.min(pagina, paginas);
  const desde = (actual - 1) * porPagina;
  const visibles = filas.slice(desde, desde + porPagina);
  const ir = (n) => {
    setPagina(n);
    envoltura.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const clase = (c) => [c.prioridad ? `col-${c.prioridad}` : "", c.num ? "num" : "", c.nowrap ? "nowrap" : ""].join(" ").trim() || undefined;
  return (
    <>
      <div className="tabla-scroll" ref={envoltura}>
        <table>
          <caption className="sr-only">{titulo}</caption>
          <thead>
            <tr>
              {columnas.map((c) => (
                <th key={c.clave} scope="col" className={clase(c)}>{c.etiqueta}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 && (
              <tr>
                <td colSpan={columnas.length} className="tabla-vacia">{vacio}</td>
              </tr>
            )}
            {visibles.map((fila) => (
              <Fragment key={fila[clave]}>
                <tr>
                  {columnas.map((c) => (
                    <td key={c.clave} className={clase(c)}>{c.render ? c.render(fila) : fila[c.clave]}</td>
                  ))}
                </tr>
                {filaExtra?.(fila, columnas.length)}
              </Fragment>
            ))}
          </tbody>
          {pie}
        </table>
      </div>
      <Paginacion pagina={actual} paginas={paginas} total={filas.length} desde={desde + 1} hasta={Math.min(desde + porPagina, filas.length)} nombre={nombre} onIr={ir} />
    </>
  );
}

/* ───────── Diálogo de confirmación (<dialog> nativo: foco atrapado, Escape, fondo inerte) ───────── */

export function Confirmar({ abierto, titulo, children, confirmar, cancelar = "Cancelar", onConfirmar, onCancelar, ocupado }) {
  const ref = useRef(null);
  const cancelarRef = useRef(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (abierto && !d.open) {
      d.showModal();
      cancelarRef.current?.focus(); // foco inicial en la opción segura
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      className="dialogo"
      role="alertdialog"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-d`}
      onCancel={(e) => {
        e.preventDefault();
        if (!ocupado) onCancelar();
      }}
    >
      {abierto && (
        <>
          <h2 id={`${id}-t`}>{titulo}</h2>
          <div id={`${id}-d`} className="dialogo__texto">{children}</div>
          <div className="dialogo__acciones">
            <button type="button" ref={cancelarRef} className="btn btn-secundario" onClick={onCancelar} disabled={ocupado}>
              {cancelar}
            </button>
            <button type="button" className="btn btn-primario" onClick={onConfirmar} disabled={ocupado} aria-busy={ocupado || undefined}>
              {ocupado ? "Procesando…" : confirmar}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

/* ───────── Gráfica de barras (SVG) con tabla equivalente ───────── */

const redondeoLindo = (max) => {
  if (max <= 0) return 1;
  const e = 10 ** Math.floor(Math.log10(max));
  const m = max / e;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e;
};

export function GraficaBarras({ datos, resumen, formatoValor, unidad }) {
  const W = 640, H = 220, M = { t: 10, r: 8, b: 30, l: 62 };
  const maximo = redondeoLindo(Math.max(...datos.map((d) => d.valor), 0));
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const paso = iw / datos.length;
  const ancho = Math.max(Math.min(paso * 0.7, 28), 3);
  const cadaN = Math.ceil(datos.length / 8);
  const eje = (v) => formatoValor(v).replace(/\.00$/, "");
  const marcas = [0, 1, 2, 3, 4].map((i) => (maximo / 4) * i);

  return (
    <figure className="grafica">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={resumen}>
        {marcas.map((m) => {
          const y = M.t + ih - (m / maximo) * ih;
          return (
            <g key={m}>
              <line x1={M.l} x2={W - M.r} y1={y} y2={y} className="grafica__linea" />
              <text x={M.l - 8} y={y + 4} textAnchor="end" className="grafica__texto">{eje(m)}</text>
            </g>
          );
        })}
        {datos.map((d, i) => {
          const h = (d.valor / maximo) * ih;
          const x = M.l + paso * i + (paso - ancho) / 2;
          return (
            <g key={d.etiqueta}>
              <rect x={x} y={M.t + ih - h} width={ancho} height={Math.max(h, d.valor > 0 ? 1 : 0)} rx="2" className="grafica__barra" tabIndex={0}>
                <title>{`${d.etiqueta}: ${formatoValor(d.valor)}`}</title>
              </rect>
              {i % cadaN === 0 && (
                <text x={x + ancho / 2} y={H - 10} textAnchor="middle" className="grafica__texto">{d.etiqueta}</text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="grafica__tabla">
        <summary>Ver estos datos en tabla</summary>
        <div className="tabla-scroll">
          <table>
            <caption className="sr-only">{resumen}</caption>
            <thead><tr><th scope="col">Día</th><th scope="col" className="num">{unidad}</th></tr></thead>
            <tbody>
              {datos.map((d) => (
                <tr key={d.etiqueta}><td>{d.etiqueta}</td><td className="num">{formatoValor(d.valor)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}


/** Selector de filtro (lista de [valor, texto]); el primer valor "" significa "todos". */
export function Filtro({ id, etiqueta, valor, onCambio, opciones }) {
  return (
    <div className="campo campo--filtro">
      <label htmlFor={id}>{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => onCambio(e.target.value)}>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );
}
