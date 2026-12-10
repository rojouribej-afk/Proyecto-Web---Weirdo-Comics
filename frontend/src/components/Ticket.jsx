import { useEffect, useId, useRef } from "react";
import { Printer } from "lucide-react";
import { dinero, fechaHora } from "../utils/format";
import { imprimirTicket } from "../utils/imprimir";

/** Ticket de venta (re1): datos tomados de la BD (venta, detalle_venta y pago_venta). */
export function Ticket({ t }) {
  return (
    <article className="ticket imprimible" aria-label={`Ticket ${t.folio}`}>
      <h4>WEIRDO COMICS</h4>
      <p className="ticket__sub">Ticket de venta · {t.folio}</p>
      <div className="ticket__fila"><span>Fecha</span><span>{fechaHora(t.fecha)}</span></div>
      <div className="ticket__fila"><span>Atendió</span><span>{t.cajero}</span></div>
      <hr />
      {t.items.map((i) => (
        <div key={i.productoId} className="ticket__linea">
          <div>{i.titulo}</div>
          <div className="ticket__fila"><span>{i.cantidad} × {dinero(i.precio)}</span><span>{dinero(i.subtotal)}</span></div>
        </div>
      ))}
      <hr />
      <div className="ticket__fila"><span>Subtotal</span><span>{dinero(t.subtotal)}</span></div>
      {t.descuento > 0 && <div className="ticket__fila"><span>Descuento cómics (10 %)</span><span>-{dinero(t.descuento)}</span></div>}
      {t.impuestos > 0 && <div className="ticket__fila"><span>IVA artículos (16 %)</span><span>{dinero(t.impuestos)}</span></div>}
      <div className="ticket__fila ticket__fila--total"><span>TOTAL</span><span>{dinero(t.total)}</span></div>
      <hr />
      {t.pagos.map((p, i) => <div key={i} className="ticket__fila"><span>Pago {p.forma_pago}</span><span>{dinero(p.monto)}</span></div>)}
      <div className="ticket__fila"><span>Cambio</span><span>{dinero(t.cambio)}</span></div>
      <p className="ticket__pie">¡Gracias por tu compra!</p>
    </article>
  );
}

export function DialogoTicket({ ticket, onCerrar }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (ticket && !d.open) d.showModal();
    if (!ticket && d.open) d.close();
  }, [ticket]);
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby={`${id}-t`} onCancel={(e) => { e.preventDefault(); onCerrar(); }}>
      {ticket && (
        <>
          <h2 id={`${id}-t`} className="no-imprimir">Ticket {ticket.folio}</h2>
          <Ticket t={ticket} />
          <div className="dialogo__acciones no-imprimir">
            <button type="button" className="btn btn-primario" onClick={(e) => imprimirTicket(e.currentTarget.closest("dialog").querySelector(".ticket"))}><Printer size={16} aria-hidden="true" /> Imprimir ticket</button>
            <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cerrar</button>
          </div>
        </>
      )}
    </dialog>
  );
}

/** Comprobante de compra (pedido a proveedor): datos de pedido, detalle_pedido y kardex. */
export function DialogoComprobante({ comp, onCerrar }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (comp && !d.open) d.showModal();
    if (!comp && d.open) d.close();
  }, [comp]);
  const p = comp?.pedido;
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby={`${id}-t`} onCancel={(e) => { e.preventDefault(); onCerrar(); }}>
      {comp && (
        <>
          <h2 id={`${id}-t`} className="no-imprimir">Comprobante {comp.folio}</h2>
          <article className="ticket imprimible" aria-label={`Comprobante ${comp.folio}`}>
            <h4>WEIRDO COMICS</h4>
            <p className="ticket__sub">Comprobante de compra · {comp.folio}</p>
            <div className="ticket__fila"><span>Proveedor</span><span>{p.proveedor}</span></div>
            {p.proveedor_rfc && <div className="ticket__fila"><span>RFC/CNT</span><span>{p.proveedor_rfc}</span></div>}
            <div className="ticket__fila"><span>Fecha</span><span>{fechaHora(p.fecha)}</span></div>
            {p.fecha_entrega_esperada && <div className="ticket__fila"><span>Entrega esperada</span><span>{String(p.fecha_entrega_esperada).slice(0, 10)}</span></div>}
            {p.fecha_recepcion && <div className="ticket__fila"><span>Recepción</span><span>{fechaHora(p.fecha_recepcion)}</span></div>}
            <div className="ticket__fila"><span>Estado</span><span>{p.estado}</span></div>
            <div className="ticket__fila"><span>Registró</span><span>{p.usuario}</span></div>
            <hr />
            {comp.items.map((i) => (
              <div key={i.id_detalle_pedido} className="ticket__linea">
                <div>{i.titulo}</div>
                <div className="ticket__fila"><span>{i.cantidad} × {dinero(i.costo_unitario)}</span><span>{dinero(i.subtotal)}</span></div>
              </div>
            ))}
            <hr />
            <div className="ticket__fila ticket__fila--total"><span>TOTAL</span><span>{dinero(comp.total)}</span></div>
            {comp.movimientos.length > 0 && <p className="ticket__pie">Entrada a inventario registrada en kardex ({comp.movimientos.length} movimiento{comp.movimientos.length > 1 ? "s" : ""}).</p>}
          </article>
          <div className="dialogo__acciones no-imprimir">
            <button type="button" className="btn btn-primario" onClick={(e) => imprimirTicket(e.currentTarget.closest("dialog").querySelector(".ticket"))}><Printer size={16} aria-hidden="true" /> Imprimir comprobante</button>
            <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cerrar</button>
          </div>
        </>
      )}
    </dialog>
  );
}
