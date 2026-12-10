import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Imagen from "../components/Imagen";
import { DialogoComprobante } from "../components/Ticket";
import { DialogoSalida, Vistas, armarPasos } from "../components/Pasos";
import { Buscador, Campo, Confirmar, Conteo, Estado, FiltroActivo, ResumenErrores, Tabla, Vacio } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { useAccion } from "../hooks/useAccion";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { useVistaEdicion } from "../hooks/useVistaEdicion";
import { useStore } from "../data/store";
import { dinero, fechaCorta, hoyISO, idFmt, num, plural, redondear } from "../utils/format";

const TONOS = { Creado: "neutro", Enviado: "info", Recibido: "ok" };

export default function Pedidos() {
  usePageTitle("Pedidos");
  const { pedidos, proveedores, productos, crearPedido, enviarPedido, recibirPedido, detallePedido, comprobantePedido } = useStore();
  const { showToast } = useToast();
  const accion = useAccion();
  const navegar = useNavigate();
  const vista = useVistaEdicion();
  const [busqueda, setBusqueda] = useState("");
  const [abiertos, setAbiertos] = useState([]);
  const [detalles, setDetalles] = useState({}); // id → líneas del pedido
  const [recibiendo, setRecibiendo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [comprobante, setComprobante] = useState(null);

  const provActivos = proveedores.filter((p) => p.activo);
  const prodActivos = productos.filter((p) => p.activo);
  const prod = (id) => productos.find((p) => p.id === Number(id));

  // Línea en edición (se agrega a la lista del pedido con "Agregar producto")
  const [linea, setLinea] = useState({ productoId: String(prodActivos[0]?.id ?? ""), cantidad: "", costo: String(prodActivos[0]?.costo ?? "") });
  const [errLinea, setErrLinea] = useState("");

  const inicial = { proveedorId: String(provActivos[0]?.id ?? ""), lineas: [], entrega: "", observaciones: "" };
  const validar = (v) => {
    const e = {};
    if (!v.proveedorId) e.proveedorId = "Elige un proveedor activo";
    if (!v.entrega) e.entrega = "Elige la fecha de entrega esperada";
    else if (v.entrega < hoyISO()) e.entrega = "La fecha de entrega no puede ser anterior a hoy";
    if (!v.lineas.length) e.lineas = "Agrega al menos un producto al pedido";
    return e;
  };
  const f = useForm(inicial, validar);
  const nav = vista.con(f, "proveedorId");
  const lineas = f.valores.lineas;
  const total = redondear(lineas.reduce((s, l) => s + l.cantidad * l.costo, 0));

  const elegirProducto = (e) => {
    const p = prod(e.target.value);
    setLinea({ ...linea, productoId: e.target.value, costo: p ? String(p.costo) : "" });
  };

  const agregarLinea = () => {
    const p = prod(linea.productoId);
    const cant = num(linea.cantidad);
    const costo = num(linea.costo);
    if (!p) return setErrLinea("Elige el producto que vas a pedir");
    if (!(Number.isInteger(cant) && cant >= 1)) return setErrLinea("Escribe una cantidad entera de 1 o más");
    if (!(costo > 0)) return setErrLinea("Escribe el costo unitario (mayor que 0)");
    setErrLinea("");
    // Si el producto ya está en el pedido, se suma la cantidad (sin renglones duplicados)
    const existe = lineas.find((l) => l.productoId === p.id);
    f.poner({
      lineas: existe
        ? lineas.map((l) => (l.productoId === p.id ? { ...l, cantidad: l.cantidad + cant, costo } : l))
        : [...lineas, { productoId: p.id, titulo: p.titulo, cantidad: cant, costo }],
    });
    setLinea({ ...linea, cantidad: "" });
  };
  const quitarLinea = (id) => f.poner({ lineas: lineas.filter((l) => l.productoId !== id) });

  const crear = f.enviar(async (v) => {
    const r = await accion(
      {
        cargando: ["Creando pedido…", "Por favor espera"],
        exito: (p) => ({ titulo: "Pedido creado", mensaje: `${idFmt("PED", p.id)} · ${plural(v.lineas.length, "producto", "productos")} · ${dinero(total)}` }),
        error: (err) => ({ titulo: "No se pudo crear el pedido", mensaje: err.message }),
      },
      () => crearPedido({ proveedorId: v.proveedorId, lineas: v.lineas, entrega: v.entrega, observaciones: v.observaciones })
    );
    if (r.ok) nav.terminar();
  });

  const enviar = async (p) => {
    const r = await accion(
      { cargando: ["Enviando pedido…", "Por favor espera"], exito: { titulo: "Pedido enviado", mensaje: `${idFmt("PED", p.id)} a ${p.proveedor}` }, error: (err) => ({ titulo: "No se pudo enviar el pedido", mensaje: err.message }) },
      () => enviarPedido(p.id)
    );
    return r;
  };

  const confirmarRecepcion = async () => {
    const p = recibiendo;
    setOcupado(true);
    const r = await accion(
      {
        cargando: ["Registrando recepción…", "Actualizando el inventario"],
        exito: {
          titulo: "Pedido recibido", mensaje: `${idFmt("PED", p.id)} sumado al inventario`,
          opciones: { action: { label: "Ver inventario", onClick: () => navegar("/inventario") } },
        },
        error: (err) => ({ titulo: "No se pudo registrar la recepción", mensaje: err.message }),
      },
      () => recibirPedido(p.id)
    );
    setOcupado(false);
    if (r.ok) setRecibiendo(null);
  };

  const verComprobante = async (p) => {
    try { setComprobante(await comprobantePedido(p.id)); }
    catch (err) { showToast("error", "No se pudo cargar el comprobante", err.message); }
  };

  const alternarDetalle = async (id) => {
    if (abiertos.includes(id)) return setAbiertos((l) => l.filter((x) => x !== id));
    setAbiertos((l) => [...l, id]);
    if (!detalles[id]) {
      try { const items = await detallePedido(id); setDetalles((d) => ({ ...d, [id]: items })); }
      catch (err) { showToast("error", "No se pudo cargar el detalle", err.message); setAbiertos((l) => l.filter((x) => x !== id)); }
    }
  };

  // Para el diálogo de recepción: líneas del pedido (se piden al abrirlo)
  const pedirRecepcion = async (p) => {
    if (!detalles[p.id]) {
      try { const items = await detallePedido(p.id); setDetalles((d) => ({ ...d, [p.id]: items })); } catch { /* se confirma igual */ }
    }
    setRecibiendo(p);
  };

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const lista = [...pedidos].sort((a, b) => b.id - a.id);
    return q ? lista.filter((p) => [idFmt("PED", p.id), p.proveedor, p.estado].some((t) => t.toLowerCase().includes(q))) : lista;
  }, [pedidos, busqueda]);

  const columnas = [
    { clave: "id", etiqueta: "ID Pedido", nowrap: true, render: (p) => idFmt("PED", p.id) },
    { clave: "prov", etiqueta: "Proveedor", render: (p) => p.proveedor },
    { clave: "fecha", etiqueta: "Fecha", prioridad: "ter", nowrap: true, render: (p) => fechaCorta(p.fecha) },
    { clave: "entrega", etiqueta: "Entrega esperada", prioridad: "ter", nowrap: true, render: (p) => (p.entrega ? fechaCorta(p.entrega) : "—") },
    { clave: "total", etiqueta: "Total", num: true, render: (p) => dinero(p.total) },
    { clave: "usuario", etiqueta: "Registró", prioridad: "sec", render: (p) => p.usuario },
    { clave: "estado", etiqueta: "Estado", render: (p) => <Estado tono={TONOS[p.estado]}>{p.estado}</Estado> },
    { clave: "acciones", etiqueta: "Acciones", render: (p) => (
      <div className="acciones-fila">
        <button type="button" className="btn btn-sm btn-secundario" aria-expanded={abiertos.includes(p.id)} aria-controls={`det-${p.id}`}
          aria-label={`${abiertos.includes(p.id) ? "Ocultar" : "Ver"} detalles de ${idFmt("PED", p.id)}`} onClick={() => alternarDetalle(p.id)}>Detalles</button>
        <button type="button" className="btn btn-sm btn-secundario" aria-label={`Ver comprobante de ${idFmt("PED", p.id)}`} onClick={() => verComprobante(p)}>Comprobante</button>
        {p.estado === "Creado" && <button type="button" className="btn btn-sm btn-primario" aria-label={`Enviar ${idFmt("PED", p.id)}`} onClick={() => enviar(p)}>Enviar</button>}
        {p.estado === "Enviado" && <button type="button" className="btn btn-sm btn-primario" aria-label={`Marcar ${idFmt("PED", p.id)} como recibido`} onClick={() => pedirRecepcion(p)}>Recibido</button>}
      </div>
    ) },
  ];

  const detalle = (p, n) =>
    abiertos.includes(p.id) && (
      <tr key={`d${p.id}`} className="fila-detalle" id={`det-${p.id}`}>
        <td colSpan={n}>
          {!detalles[p.id] ? <p className="nota" role="status">Cargando detalle…</p> : (
            <ul className="lista-detalle">
              {detalles[p.id].map((l) => (
                <li key={l.id_detalle_pedido}>
                  <strong>{l.titulo}</strong> · {l.cantidad} × {dinero(l.costo_unitario)} = {dinero(l.subtotal)}
                </li>
              ))}
            </ul>
          )}
        </td>
      </tr>
    );

  const pasos = armarPasos({ detalleLista: `Pedidos · ${pedidos.length}`, nuevo: "Nuevo Pedido", editando: null, sucio: f.sucio });
  const lineasRec = recibiendo ? detalles[recibiendo.id] ?? [] : [];

  return (
    <>
      <h2>Gestión de Pedidos</h2>
      <Vistas etiqueta="Vistas de pedidos" pasos={pasos} actual={vista.paso} onIr={nav.ir} panelRef={vista.panelRef}>
        {vista.paso === "catalogo" ? (
          <section aria-labelledby="t-lista">
            <div className="panel__cabecera">
              <h3 id="t-lista">Pedidos a proveedores</h3>
              <button type="button" className="btn btn-primario" onClick={nav.nuevo}><Plus size={16} aria-hidden="true" /> Nuevo Pedido</button>
            </div>
            <Buscador etiqueta="Buscar pedido" placeholder="Buscar por folio, proveedor o estado..." valor={busqueda} onCambio={setBusqueda} />
            {busqueda && <div className="etiquetas"><FiltroActivo etiquetaQuitar="Quitar búsqueda" onQuitar={() => setBusqueda("")}>Búsqueda: “{busqueda}”</FiltroActivo></div>}
            <Conteo mostrados={filtrados.length} total={pedidos.length} singular="pedido" plural="pedidos" />
            <Tabla
              titulo="Pedidos a proveedores" nombre="pedidos" clavePagina={busqueda} columnas={columnas} filas={filtrados} filaExtra={detalle}
              vacio={pedidos.length === 0
                ? <Vacio titulo="Aún no hay pedidos" accion={<button type="button" className="btn btn-primario" onClick={nav.nuevo}>Nuevo Pedido</button>}>Crea el primero para verlo aquí.</Vacio>
                : <Vacio titulo={`Sin resultados para “${busqueda}”`} accion={<button type="button" className="btn btn-secundario" onClick={() => setBusqueda("")}>Borrar búsqueda</button>}>Prueba con el folio, el proveedor o el estado.</Vacio>}
            />
          </section>
        ) : (
          <form className="nuevo" onSubmit={crear} noValidate aria-labelledby="t-form">
            <h3 id="t-form">Nuevo Pedido</h3>
            <ResumenErrores f={f} />
            <div className="grid-form">
              <Campo f={f} name="proveedorId" label="Proveedor" as="select" className="completo">
                {provActivos.map((p) => <option key={p.id} value={p.id}>{p.empresa}</option>)}
              </Campo>
              <Campo f={f} name="entrega" label="Fecha de entrega esperada" type="date" min={hoyISO()} />
              <Campo f={f} name="observaciones" label="Observaciones" opcional maxLength={200} placeholder="Notas del pedido" />
            </div>

            <fieldset className="linea-pedido">
              <legend>Productos del pedido</legend>
              <div className="grid-form">
                <div className="campo">
                  <label htmlFor="linea-producto">Producto</label>
                  <select id="linea-producto" value={linea.productoId} onChange={elegirProducto}>
                    {prodActivos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="linea-cantidad">Cantidad</label>
                  <input id="linea-cantidad" type="number" min="1" step="1" inputMode="numeric" placeholder="0" value={linea.cantidad}
                    onChange={(e) => setLinea({ ...linea, cantidad: e.target.value })} aria-invalid={errLinea ? "true" : undefined} aria-describedby={errLinea ? "linea-error" : undefined} />
                </div>
                <div className="campo">
                  <label htmlFor="linea-costo">Costo unitario</label>
                  <input id="linea-costo" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" value={linea.costo}
                    onChange={(e) => setLinea({ ...linea, costo: e.target.value })} />
                </div>
              </div>
              {errLinea && <p id="linea-error" className="campo__error" role="alert">{errLinea}</p>}
              <button type="button" className="btn btn-secundario" onClick={agregarLinea}><Plus size={16} aria-hidden="true" /> Agregar producto</button>

              {f.visibles.lineas && <p id="lineas" className="campo__error" tabIndex={-1}>{f.visibles.lineas}</p>}
              {lineas.length > 0 && (
                <div className="tabla-scroll">
                  <table>
                    <caption className="sr-only">Productos agregados al pedido</caption>
                    <thead><tr><th scope="col">Producto</th><th scope="col" className="num">Cantidad</th><th scope="col" className="num">Costo</th><th scope="col" className="num">Subtotal</th><th scope="col"><span className="sr-only">Quitar</span></th></tr></thead>
                    <tbody>
                      {lineas.map((l) => (
                        <tr key={l.productoId}>
                          <td><span className="celda-producto"><Imagen src={prod(l.productoId)?.imagen} alt={l.titulo} tam="sm" />{l.titulo}</span></td>
                          <td className="num">{l.cantidad}</td><td className="num">{dinero(l.costo)}</td><td className="num">{dinero(l.cantidad * l.costo)}</td>
                          <td><button type="button" className="btn btn-sm btn-peligro" aria-label={`Quitar ${l.titulo}`} onClick={() => quitarLinea(l.productoId)}><Trash2 size={14} aria-hidden="true" /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </fieldset>

            <p className="nota nota--sep">Total estimado del pedido: <strong>{dinero(total)}</strong></p>
            <div className="acciones-form">
              <button type="submit" className="btn btn-primario">Crear Pedido</button>
              <button type="button" className="btn btn-secundario" onClick={nav.cancelar}>Cancelar</button>
            </div>
          </form>
        )}
      </Vistas>

      <DialogoComprobante comp={comprobante} onCerrar={() => setComprobante(null)} />
      <DialogoSalida vista={vista} nav={nav} texto="Tienes datos del pedido sin guardar. Si sales ahora, se perderán." />
      <Confirmar
        abierto={!!recibiendo} ocupado={ocupado} confirmar="Recibir pedido"
        titulo={recibiendo ? `¿Recibir el pedido ${idFmt("PED", recibiendo.id)}?` : ""}
        onCancelar={() => setRecibiendo(null)} onConfirmar={confirmarRecepcion}
      >
        {recibiendo && (
          <>
            <p>Se sumarán al inventario (y se registrará una entrada en el kardex):</p>
            <ul>{lineasRec.map((l) => <li key={l.id_detalle_pedido}>{l.titulo}: +{l.cantidad}</li>)}</ul>
            <p>Para corregirlo después tendrás que hacer un ajuste manual.</p>
          </>
        )}
      </Confirmar>
    </>
  );
}
