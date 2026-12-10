import { useEffect, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import Imagen from "../components/Imagen";
import { Vistas } from "../components/Pasos";
import { DialogoTicket } from "../components/Ticket";
import { Buscador, Campo, Conteo, Estado, ResumenErrores, Tabla, Vacio } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { useAccion } from "../hooks/useAccion";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { useStore } from "../data/store";
import { dinero, fechaHora, hoyISO, num, plural, redondear } from "../utils/format";

const INICIAL = { pago: "Efectivo", monto: "", mTarjeta: "", mTransf: "", mEfectivo: "" };

/** Dos pasos en secuencia: 1 Productos → 2 Cobro (la URL guarda el paso: ?paso=cobro). */
export default function Ventas() {
  usePageTitle("Ventas");
  const { productos, ventas, registrarVenta, ticket: pedirTicket } = useStore();
  const { showToast } = useToast();
  const accion = useAccion();
  const [params, setParams] = useSearchParams();
  const paso = ["cobro", "tickets"].includes(params.get("paso")) ? params.get("paso") : "productos";
  const irA = (c) => setParams(c === "productos" ? {} : { paso: c });
  const panelRef = useRef(null);
  const primera = useRef(true);
  const activos = productos.filter((p) => p.activo);
  const [carrito, setCarrito] = useState([]); // { productoId, cantidad (texto) }
  const [busca, setBusca] = useState("");
  const [errBusca, setErrBusca] = useState("");
  const [verTicket, setVerTicket] = useState(null);
  const [qTickets, setQTickets] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    panelRef.current?.focus({ preventScroll: true });
  }, [paso]);

  // Un enlace directo al cobro sin productos vuelve al paso 1
  useEffect(() => {
    if (paso === "cobro" && !carrito.length) setParams({}, { replace: true });
  }, [paso, carrito.length, setParams]);

  const etiqueta = (p) => `${p.titulo} — ${p.isbn}`;
  const lineas = carrito.map((c) => {
    const p = productos.find((x) => x.id === c.productoId);
    const cant = num(c.cantidad);
    return { ...c, id: c.productoId, p, cant, sub: redondear((Number.isFinite(cant) ? cant : 0) * p.precio) };
  });
  const subtotal = redondear(lineas.reduce((s, l) => s + l.sub, 0));
  const comics = lineas.filter((l) => l.p.tipo === "Cómic");
  const unidadesComic = comics.reduce((s, l) => s + (l.cant || 0), 0);
  const descuento = unidadesComic >= 5 ? redondear(comics.reduce((s, l) => s + l.sub, 0) * 0.1) : 0; // RN-008
  const iva = redondear(lineas.filter((l) => l.p.tipo !== "Cómic").reduce((s, l) => s + l.sub, 0) * 0.16); // DN-02: IVA solo artículos
  const total = redondear(subtotal - descuento + iva);

  const pagosMixtos = (v) =>
    [["Tarjeta", v.mTarjeta], ["Transferencia", v.mTransf], ["Efectivo", v.mEfectivo]]
      .map(([forma, m]) => ({ forma, monto: num(m) }))
      .filter((p) => Number.isFinite(p.monto) && p.monto > 0);

  const validar = (v) => {
    const e = {};
    if (!carrito.length) e["buscar-producto"] = "Agrega al menos un producto a la venta";
    lineas.forEach((l) => {
      if (!(Number.isInteger(l.cant) && l.cant >= 1 && l.cant <= l.p.stock))
        e[`cant-${l.id}`] = `${l.p.titulo}: la cantidad debe estar entre 1 y ${l.p.stock}`;
    });
    if (v.pago === "Mixto") {
      const m = pagosMixtos(v);
      const noEf = redondear(m.filter((p) => p.forma !== "Efectivo").reduce((s, p) => s + p.monto, 0));
      const suma = redondear(m.reduce((s, p) => s + p.monto, 0));
      if (m.length < 2) e.mTarjeta = "El pago Mixto necesita al menos dos formas de pago con monto";
      else if (noEf > total) e.mTarjeta = `Tarjeta y transferencia no pueden exceder el saldo (${dinero(total)}); el cambio solo sale del efectivo`;
      else if (carrito.length && suma < total) e.mEfectivo = `Los pagos suman ${dinero(suma)} y no cubren el total (${dinero(total)})`;
      return e;
    }
    const pagado = num(v.monto);
    if (v.monto === "") e.monto = "Escribe el monto pagado";
    else if (carrito.length && !(pagado >= total)) e.monto = `El monto pagado debe cubrir el total (${dinero(total)})`;
    else if (carrito.length && v.pago !== "Efectivo" && pagado > total) e.monto = `${v.pago} no puede exceder el total (${dinero(total)}); solo el efectivo da cambio`;
    return e;
  };
  const f = useForm(INICIAL, validar);
  const pagado = f.valores.pago === "Mixto" ? redondear(pagosMixtos(f.valores).reduce((s, p) => s + p.monto, 0)) : num(f.valores.monto);
  const cambio = Number.isFinite(pagado) && pagado > total ? redondear(pagado - total) : 0;

  const agregar = () => {
    const q = busca.trim().toLowerCase();
    if (!q) return setErrBusca("Escribe un título o código para buscar el producto");
    const exacto = activos.find((p) => etiqueta(p).toLowerCase() === q);
    const coinc = exacto ? [exacto] : activos.filter((p) => p.titulo.toLowerCase().includes(q) || p.isbn.toLowerCase().includes(q));
    if (coinc.length === 0) return setErrBusca(`No hay productos activos que coincidan con “${busca.trim()}”`);
    if (coinc.length > 1) return setErrBusca(`Hay ${coinc.length} coincidencias; elige una de la lista o escribe más del nombre`);
    const p = coinc[0];
    const enCarrito = carrito.find((c) => c.productoId === p.id);
    if (p.stock === 0) return setErrBusca(`“${p.titulo}” está agotado`);
    if (enCarrito && num(enCarrito.cantidad) >= p.stock) return setErrBusca(`Ya agregaste todas las existencias de “${p.titulo}” (${p.stock})`);
    setErrBusca("");
    setBusca("");
    setCarrito((l) =>
      enCarrito
        ? l.map((c) => (c.productoId === p.id ? { ...c, cantidad: String(num(c.cantidad) + 1) } : c))
        : [...l, { productoId: p.id, cantidad: "1" }]
    );
  };

  const quitar = (l) => {
    setCarrito((c) => c.filter((x) => x.productoId !== l.id));
    showToast("info", "Producto quitado", l.p.titulo, {
      action: { label: "Deshacer", onClick: () => setCarrito((c) => (c.some((x) => x.productoId === l.id) ? c : [...c, { productoId: l.id, cantidad: l.cantidad }])) },
    });
    document.getElementById("buscar-producto")?.focus();
  };

  // Paso 2 solo si hay algo que cobrar
  const irAlCobro = () => {
    if (!carrito.length) {
      setErrBusca("Agrega al menos un producto antes de pasar al cobro");
      return document.getElementById("buscar-producto")?.focus();
    }
    // CP-13: no se pasa al cobro si alguna cantidad excede las existencias (error en línea)
    const errs = Object.keys(validar(f.valores)).filter((k) => k.startsWith("cant-"));
    if (errs.length) { f.mostrarErrores(); return document.getElementById(errs[0])?.focus(); }
    irA("cobro");
  };
  const irAPaso = (c) => (c === "cobro" ? irAlCobro() : irA("productos"));

  const completarBase = f.enviar(async (v) => {
    const r = await accion(
      {
        cargando: ["Registrando venta…", "Por favor espera"],
        exito: (venta) => ({
          titulo: `Venta ${venta.folio} registrada`,
          mensaje: `Total ${dinero(venta.total)}${venta.cambio > 0 ? ` · Cambio ${dinero(venta.cambio)}` : ""}`,
          opciones: { action: { label: "Ver ticket", onClick: () => abrirTicket(venta.folio) } },
        }),
        error: (err) => ({ titulo: "No se pudo completar la venta", mensaje: `${err.message} Ajusta los datos e inténtalo de nuevo.` }),
      },
      () => registrarVenta({
        items: lineas.map((l) => ({ productoId: l.id, cantidad: l.cant })),
        pago: v.pago, monto: v.monto, pagos: v.pago === "Mixto" ? pagosMixtos(v) : [],
      })
    );
    if (r.ok) {
      setCarrito([]); f.reset(); irA("productos");
      abrirTicket(r.valor.folio); // re1: el ticket se muestra al confirmar la venta
    }
  });
  // Si el problema está en los productos, el resumen de errores se muestra en el paso 1
  const completar = (e) => {
    const errs = Object.keys(validar(f.valores));
    if (errs.some((k) => k === "buscar-producto" || k.startsWith("cant-"))) irA("productos");
    return completarBase(e);
  };

  const abrirTicket = async (folio) => {
    try { setVerTicket(await pedirTicket(folio)); }
    catch (err) { showToast("error", "No se pudo abrir el ticket", err.message); }
  };

  const cancelar = () => {
    if (!carrito.length && !f.sucio) return f.reset();
    const prevCarrito = carrito;
    const prevValores = f.valores;
    setCarrito([]);
    f.reset();
    setErrBusca("");
    irA("productos");
    showToast("info", "Venta cancelada", `Se descartaron ${plural(prevCarrito.length, "producto", "productos")}.`, {
      action: { label: "Deshacer", onClick: () => { setCarrito(prevCarrito); f.poner(prevValores); } },
    });
  };

  const columnas = [
    { clave: "p", etiqueta: "Producto", render: (l) => <span className="celda-producto"><Imagen src={l.p.imagen} alt={l.p.titulo} tam="sm" />{l.p.titulo}</span> },
    { clave: "precio", etiqueta: "Precio unit.", num: true, prioridad: "sec", render: (l) => dinero(l.p.precio) },
    { clave: "cant", etiqueta: "Cantidad", render: (l) => (
      <>
        <input id={`cant-${l.id}`} className="cant" type="number" min="1" max={l.p.stock} step="1" inputMode="numeric"
          aria-label={`Cantidad de ${l.p.titulo}`} value={l.cantidad}
          aria-invalid={f.visibles[`cant-${l.id}`] ? "true" : undefined}
          aria-describedby={f.visibles[`cant-${l.id}`] ? `err-cant-${l.id}` : undefined}
          onChange={(e) => setCarrito((c) => c.map((x) => (x.productoId === l.id ? { ...x, cantidad: e.target.value } : x)))} />
        {f.visibles[`cant-${l.id}`] && <p id={`err-cant-${l.id}`} className="campo__error"><AlertCircle size={14} aria-hidden="true" /><span>Máximo {l.p.stock}</span></p>}
        <span className="sub">{l.p.stock} disponibles</span>
      </>
    ) },
    { clave: "sub", etiqueta: "Subtotal", num: true, render: (l) => dinero(l.sub) },
    { clave: "acc", etiqueta: "Acción", render: (l) => (
      <button type="button" className="btn btn-sm btn-peligro" aria-label={`Quitar ${l.p.titulo} de la venta`} onClick={() => quitar(l)}>Quitar</button>
    ) },
  ];

  const pasos = [
    { clave: "productos", titulo: "Productos", detalle: plural(carrito.length, "producto", "productos") + " en la venta" },
    { clave: "cobro", titulo: "Cobro", detalle: carrito.length ? `Total ${dinero(total)}` : "Forma de pago y monto" },
    { clave: "tickets", titulo: "Tickets", detalle: `${ventas.length} tickets emitidos` },
  ];

  // Historial de tickets (re1): filtro por folio/cajero y rango de fechas
  const errRango = desde && hasta && desde > hasta ? "La fecha de inicio no puede ser posterior a la fecha fin" : "";
  const tickets = ventas.filter((v) => {
    const q = qTickets.trim().toLowerCase();
    const dia = v.fecha.slice(0, 10);
    return (!q || v.folio.toLowerCase().includes(q) || v.cajero.toLowerCase().includes(q)) && (!desde || dia >= desde) && (!hasta || dia <= hasta);
  });
  const colTickets = [
    { clave: "folio", etiqueta: "Folio", nowrap: true },
    { clave: "fecha", etiqueta: "Fecha", prioridad: "ter", nowrap: true, render: (v) => fechaHora(v.fecha) },
    { clave: "cajero", etiqueta: "Atendió", prioridad: "sec" },
    { clave: "articulos", etiqueta: "Artículos", num: true, prioridad: "ter" },
    { clave: "pago", etiqueta: "Pago", prioridad: "sec", render: (v) => <Estado tono={v.pago === "Mixto" ? "info" : "neutro"}>{v.pago}</Estado> },
    { clave: "total", etiqueta: "Total", num: true, render: (v) => dinero(v.total) },
    { clave: "acc", etiqueta: "Acción", render: (v) => <button type="button" className="btn btn-sm btn-primario" aria-label={`Ver ticket ${v.folio}`} onClick={() => abrirTicket(v.folio)}>Ver ticket</button> },
  ];

  return (
    <>
      <h2>Nueva Venta</h2>
      <Vistas etiqueta="Pasos de la venta" pasos={pasos} actual={paso} onIr={irAPaso} panelRef={panelRef}>
        {paso === "tickets" ? (
          <section aria-labelledby="t-tickets">
            <h3 id="t-tickets">Tickets generados</h3>
            <Buscador etiqueta="Buscar ticket" placeholder="Buscar por folio o cajero..." valor={qTickets} onCambio={setQTickets} />
            <div className="grid-form">
              <div className="campo"><label htmlFor="desde">Desde</label><input id="desde" type="date" max={hoyISO()} value={desde} onChange={(e) => setDesde(e.target.value)} aria-invalid={errRango ? "true" : undefined} /></div>
              <div className="campo"><label htmlFor="hasta">Hasta</label><input id="hasta" type="date" max={hoyISO()} value={hasta} onChange={(e) => setHasta(e.target.value)} aria-invalid={errRango ? "true" : undefined} aria-describedby={errRango ? "err-rango" : undefined} />
                {errRango && <p id="err-rango" className="campo__error" role="alert">{errRango}</p>}</div>
            </div>
            <Conteo mostrados={errRango ? 0 : tickets.length} total={ventas.length} singular="ticket" plural="tickets" />
            <Tabla titulo="Tickets generados" nombre="tickets" clavePagina={`${qTickets}|${desde}|${hasta}`} clave="id" columnas={colTickets} filas={errRango ? [] : tickets}
              vacio={<Vacio titulo={ventas.length ? "Ningún ticket coincide con los filtros" : "Aún no hay tickets"}>{ventas.length ? "Cambia la búsqueda o el rango de fechas." : "Los tickets de las ventas aparecerán aquí."}</Vacio>} />
          </section>
        ) : (
        <form onSubmit={completar} noValidate>
          <ResumenErrores f={f} />

          {paso === "productos" ? (
            <section aria-labelledby="t-prod">
              <h3 id="t-prod">Productos de la venta</h3>
              <div className="buscador">
                <div className="buscador__campo campo">
                  <label htmlFor="buscar-producto" className="sr-only">Buscar producto por título o código</label>
                  <input id="buscar-producto" type="search" list="productos-venta" placeholder="Buscar producto por título o código..." value={busca}
                    onChange={(e) => { setBusca(e.target.value); setErrBusca(""); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); agregar(); } }}
                    aria-invalid={errBusca || f.visibles["buscar-producto"] ? "true" : undefined}
                    aria-describedby={errBusca || f.visibles["buscar-producto"] ? "err-buscar" : undefined} autoComplete="off" />
                  <datalist id="productos-venta">
                    {activos.filter((p) => p.stock > 0).map((p) => <option key={p.id} value={etiqueta(p)} />)}
                  </datalist>
                </div>
                <button type="button" className="btn btn-primario" onClick={agregar}>Agregar</button>
              </div>
              {(errBusca || f.visibles["buscar-producto"]) && (
                <p id="err-buscar" className="campo__error campo__error--bloque"><AlertCircle size={14} aria-hidden="true" /><span>{errBusca || f.visibles["buscar-producto"]}</span></p>
              )}

              <p className="conteo" role="status" aria-live="polite">{plural(carrito.length, "producto", "productos")} en la venta</p>
              <Tabla
                titulo="Productos de la venta" nombre="productos" columnas={columnas} filas={lineas}
                vacio={<Vacio titulo="La venta está vacía">Busca un producto por título o código y presiona “Agregar”.</Vacio>}
              />
              <div className="acciones-form">
                <button type="button" className="btn btn-primario" onClick={irAlCobro}>Continuar al Cobro</button>
                <button type="button" className="btn btn-secundario" onClick={cancelar}>Cancelar</button>
              </div>
            </section>
          ) : (
            <section aria-labelledby="t-cobro">
              <h3 id="t-cobro">Cobro</h3>
              <div className="grid-form">
                <Campo f={f} name="pago" label="Forma de pago" as="select"><option>Efectivo</option><option>Tarjeta</option><option>Transferencia</option><option>Mixto</option></Campo>
                {f.valores.pago !== "Mixto" ? (
                  <Campo f={f} name="monto" label="Monto pagado" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" ayuda={`Total a cobrar: ${dinero(total)}`} />
                ) : (
                  <>
                    <Campo f={f} name="mTarjeta" label="Monto con tarjeta" opcional type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" ayuda="Tarjeta y transferencia no generan cambio." />
                    <Campo f={f} name="mTransf" label="Monto con transferencia" opcional type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" />
                    <Campo f={f} name="mEfectivo" label="Monto en efectivo" opcional type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" ayuda={`Total a cobrar: ${dinero(total)} · El cambio sale solo del efectivo.`} />
                  </>
                )}
                <div className="completo cobro" aria-live="polite">
                  <dl>
                    <dt>Productos</dt><dd>{plural(carrito.length, "producto", "productos")}</dd>
                    <dt>Subtotal</dt><dd>{dinero(subtotal)}</dd>
                    <dt>Descuento (10 % en cómics con 5 o más)</dt><dd>{dinero(descuento)}</dd>
                    <dt>IVA (16 % en artículos)</dt><dd>{dinero(iva)}</dd>
                    <dt>Cambio</dt><dd>{dinero(cambio)}</dd>
                    <dt className="total">Total</dt><dd className="total">{dinero(total)}</dd>
                  </dl>
                </div>
              </div>
              <div className="acciones-form">
                <button type="submit" className="btn btn-primario">Completar Venta</button>
                <button type="button" className="btn btn-secundario" onClick={() => irA("productos")}>Volver a Productos</button>
                <button type="button" className="btn btn-secundario" onClick={cancelar}>Cancelar</button>
              </div>
            </section>
          )}
        </form>
        )}
      </Vistas>
      <DialogoTicket ticket={verTicket} onCerrar={() => setVerTicket(null)} />
    </>
  );
}
