import { num, redondear } from "./format";

/** Totales de una venta (RN-008: 10 % a cómics con 5+ unidades de cómic; IVA 16 % solo artículos). */
export function calcularVenta(lineas) {
  const sub = (l) => redondear((Number.isFinite(l.cant) ? l.cant : 0) * l.p.precio);
  const conSub = lineas.map((l) => ({ ...l, sub: sub(l) }));
  const subtotal = redondear(conSub.reduce((s, l) => s + l.sub, 0));
  const comics = conSub.filter((l) => l.p.tipo === "Cómic");
  const unidadesComic = comics.reduce((s, l) => s + (l.cant || 0), 0);
  const descuento = unidadesComic >= 5 ? redondear(comics.reduce((s, l) => s + l.sub, 0) * 0.1) : 0;
  const iva = redondear(conSub.filter((l) => l.p.tipo !== "Cómic").reduce((s, l) => s + l.sub, 0) * 0.16);
  const total = redondear(subtotal - descuento + iva);
  return { lineas: conSub, subtotal, descuento, iva, total, unidadesComic };
}

export const calcularCambio = (pagado, total) => (Number.isFinite(pagado) && pagado > total ? redondear(pagado - total) : 0);

/** Cantidad válida para una línea: entero entre 1 y las existencias. */
export const cantidadValida = (cant, stock) => Number.isInteger(cant) && cant >= 1 && cant <= stock;
export { num };
