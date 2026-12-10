import { describe, expect, it } from "vitest";
import { calcularCambio, calcularVenta, cantidadValida } from "./venta";

const comic = (precio, cant, stock = 50) => ({ p: { tipo: "Cómic", precio, stock }, cant });
const art = (precio, cant, stock = 50) => ({ p: { tipo: "Artículo", precio, stock }, cant });

describe("calcularVenta (CP-12, RN-008)", () => {
  it("sin descuento con menos de 5 cómics", () => {
    const r = calcularVenta([comic(100, 4)]);
    expect(r).toMatchObject({ subtotal: 400, descuento: 0, iva: 0, total: 400 });
  });
  it("10 % de descuento con 5 o más unidades de cómic", () => {
    const r = calcularVenta([comic(169, 5)]);
    expect(r.subtotal).toBe(845); expect(r.descuento).toBe(84.5); expect(r.total).toBe(760.5);
  });
  it("las unidades de cómic se suman entre títulos distintos", () => {
    expect(calcularVenta([comic(100, 2), comic(50, 3)]).descuento).toBe(35);
  });
  it("el descuento solo aplica a cómics, no a artículos", () => {
    const r = calcularVenta([comic(100, 5), art(200, 1)]);
    expect(r.descuento).toBe(50);
  });
  it("IVA 16 % solo sobre artículos", () => {
    const r = calcularVenta([art(399, 1)]);
    expect(r.iva).toBe(63.84); expect(r.total).toBe(462.84);
    expect(calcularVenta([comic(100, 1)]).iva).toBe(0);
  });
  it("venta mixta: total = subtotal − descuento + IVA (coincide con el ticket real del backend)", () => {
    const r = calcularVenta([comic(169, 5), art(399, 1)]);
    expect(r.subtotal).toBe(1244); expect(r.descuento).toBe(84.5); expect(r.iva).toBe(63.84); expect(r.total).toBe(1223.34);
  });
  it("cantidad inválida (NaN) cuenta como 0", () => { expect(calcularVenta([comic(100, NaN)]).total).toBe(0); });
  it("carrito vacío", () => { expect(calcularVenta([]).total).toBe(0); });
});

describe("cambio y stock (CP-13, CP-15)", () => {
  it("cambio = pagado − total solo si sobra", () => {
    expect(calcularCambio(2000, 1223.34)).toBe(776.66);
    expect(calcularCambio(100, 100)).toBe(0);
    expect(calcularCambio(50, 100)).toBe(0);
    expect(calcularCambio(NaN, 100)).toBe(0);
  });
  it("cantidad entre 1 y existencias", () => {
    expect(cantidadValida(1, 10)).toBe(true); expect(cantidadValida(10, 10)).toBe(true);
    expect(cantidadValida(11, 10)).toBe(false); expect(cantidadValida(0, 10)).toBe(false);
    expect(cantidadValida(1.5, 10)).toBe(false); expect(cantidadValida(NaN, 10)).toBe(false);
  });
});
