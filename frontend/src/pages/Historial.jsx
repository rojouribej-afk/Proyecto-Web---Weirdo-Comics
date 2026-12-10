import { useMemo, useState } from "react";
import { DialogoTicket } from "../components/Ticket";
import { Buscador, Conteo, Estado, Filtro, Tabla, Vacio } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { useAuth } from "../hooks/auth";
import { usePageTitle } from "../hooks/usePageTitle";
import { useStore } from "../data/store";
import { dinero, fechaHora, hoyISO } from "../utils/format";

/** Histórico de todas las ventas realizadas. Administrador: todas; Cajero: solo las suyas (lo impone el backend). */
export default function Historial() {
  usePageTitle("Historial de ventas");
  const { usuario } = useAuth();
  const { ventas, ticket: pedirTicket } = useStore();
  const { showToast } = useToast();
  const [q, setQ] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [pago, setPago] = useState("");
  const [cajero, setCajero] = useState("");
  const [verTicket, setVerTicket] = useState(null);
  const esAdmin = usuario.rol === "Administrador";

  const errRango = desde && hasta && desde > hasta ? "La fecha de inicio no puede ser posterior a la fecha fin" : "";
  const cajeros = useMemo(() => [...new Set(ventas.map((v) => v.cajero))].sort(), [ventas]);
  const filas = useMemo(() => {
    if (errRango) return [];
    const t = q.trim().toLowerCase();
    return ventas.filter((v) => {
      const dia = v.fecha.slice(0, 10);
      return (!t || v.folio.toLowerCase().includes(t) || v.cajero.toLowerCase().includes(t)) && (!desde || dia >= desde) && (!hasta || dia <= hasta) && (!pago || v.pago === pago) && (!cajero || v.cajero === cajero);
    });
  }, [ventas, q, desde, hasta, pago, cajero, errRango]);
  const importe = filas.reduce((s, v) => s + v.total, 0);
  const hayFiltro = q || desde || hasta || pago || cajero;

  const abrir = async (folio) => {
    try { setVerTicket(await pedirTicket(folio)); }
    catch (err) { showToast("error", "No se pudo abrir el ticket", err.message); }
  };

  const columnas = [
    { clave: "folio", etiqueta: "Folio", nowrap: true },
    { clave: "fecha", etiqueta: "Fecha", prioridad: "ter", nowrap: true, render: (v) => fechaHora(v.fecha) },
    { clave: "cajero", etiqueta: "Atendió", prioridad: "sec" },
    { clave: "articulos", etiqueta: "Artículos", num: true, prioridad: "ter" },
    { clave: "pago", etiqueta: "Pago", prioridad: "sec", render: (v) => <Estado tono={v.pago === "Mixto" ? "info" : "neutro"}>{v.pago}</Estado> },
    { clave: "descuento", etiqueta: "Descuento", num: true, prioridad: "ter", render: (v) => dinero(v.descuento) },
    { clave: "total", etiqueta: "Total", num: true, render: (v) => dinero(v.total) },
    { clave: "acc", etiqueta: "Acción", render: (v) => <button type="button" className="btn btn-sm btn-primario" aria-label={`Ver ticket ${v.folio}`} onClick={() => abrir(v.folio)}>Ver ticket</button> },
  ];

  return (
    <>
      <h2>Historial de Ventas</h2>
      <p className="nota">{esAdmin ? "Todas las ventas registradas." : "Tus ventas registradas."} Haz clic en “Ver ticket” para consultar el comprobante guardado.</p>
      <Buscador etiqueta="Buscar venta" placeholder="Buscar por folio o cajero..." valor={q} onCambio={setQ} />
      <div className="filtros">
        <div className="campo"><label htmlFor="h-desde">Desde</label><input id="h-desde" type="date" max={hoyISO()} value={desde} onChange={(e) => setDesde(e.target.value)} aria-invalid={errRango ? "true" : undefined} /></div>
        <div className="campo"><label htmlFor="h-hasta">Hasta</label><input id="h-hasta" type="date" max={hoyISO()} value={hasta} onChange={(e) => setHasta(e.target.value)} aria-invalid={errRango ? "true" : undefined} /></div>
        <Filtro id="h-pago" etiqueta="Forma de pago" valor={pago} onCambio={setPago} opciones={[["", "Todas"], ["Efectivo", "Efectivo"], ["Tarjeta", "Tarjeta"], ["Transferencia", "Transferencia"], ["Mixto", "Mixto"]]} />
        {esAdmin && <Filtro id="h-cajero" etiqueta="Atendió" valor={cajero} onCambio={setCajero} opciones={[["", "Todos"], ...cajeros.map((c) => [c, c])]} />}
        {hayFiltro && <button type="button" className="btn btn-secundario" onClick={() => { setQ(""); setDesde(""); setHasta(""); setPago(""); setCajero(""); }}>Limpiar filtros</button>}
      </div>
      {errRango && <p className="campo__error" role="alert">{errRango}</p>}
      <Conteo mostrados={filas.length} total={ventas.length} singular="venta" plural="ventas" />
      <p className="nota" role="status">Importe de las ventas mostradas: <strong>{dinero(importe)}</strong></p>
      <Tabla titulo="Historial de ventas" nombre="ventas" clave="id" clavePagina={`${q}|${desde}|${hasta}|${pago}|${cajero}`} columnas={columnas} filas={filas}
        vacio={<Vacio titulo={ventas.length ? "Ninguna venta coincide con los filtros" : "Aún no hay ventas"}>{ventas.length ? "Cambia la búsqueda o los filtros." : "Las ventas realizadas aparecerán aquí."}</Vacio>} />
      <DialogoTicket ticket={verTicket} onCerrar={() => setVerTicket(null)} />
    </>
  );
}
