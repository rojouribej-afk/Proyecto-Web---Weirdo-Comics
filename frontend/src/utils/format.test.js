import { describe, expect, it } from "vitest";
import { dinero, esCorreo, estadoStock, idFmt, plural, redondear, num, nombreCorto, diaISO, hoyISO } from "./format";

describe("formato", () => {
  it("dinero en MXN", () => { expect(dinero(1234.5)).toMatch(/\$1,234\.50/); expect(dinero(null)).toMatch(/\$0\.00/); });
  it("redondear a 2 decimales sin error de coma flotante", () => { expect(redondear(1.005)).toBe(1.01); expect(redondear(0.1 + 0.2)).toBe(0.3); });
  it("num convierte vacío en NaN", () => { expect(num("")).toBeNaN(); expect(num(null)).toBeNaN(); expect(num("12")).toBe(12); });
  it("idFmt rellena con ceros", () => { expect(idFmt("P", 7)).toBe("#P-0007"); expect(idFmt("PED", 12)).toBe("#PED-0012"); });
  it("plural", () => { expect(plural(1, "producto", "productos")).toBe("1 producto"); expect(plural(3, "producto", "productos")).toBe("3 productos"); });
  it("nombreCorto toma dos palabras", () => expect(nombreCorto("Juan Pérez García")).toBe("Juan Pérez"));
  it("fechas ISO", () => { expect(hoyISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(diaISO(-1) < hoyISO()).toBe(true); });
  it("esCorreo", () => {
    expect(esCorreo("a@b.mx")).toBe(true);
    ["malo", "a@b", "a b@c.mx", "@c.mx"].forEach((x) => expect(esCorreo(x)).toBe(false));
  });
});

describe("estadoStock (CP-04)", () => {
  it("Agotado, Crítico, Excedido y Normal", () => {
    expect(estadoStock({ stock: 0, min: 3, max: 20 }).texto).toBe("Agotado");
    expect(estadoStock({ stock: 3, min: 3, max: 20 }).texto).toBe("Crítico");
    expect(estadoStock({ stock: 21, min: 3, max: 20 }).texto).toBe("Excedido");
    expect(estadoStock({ stock: 10, min: 3, max: 20 }).texto).toBe("Normal");
  });
  it("sin stock máximo nunca es Excedido", () => {
    expect(estadoStock({ stock: 999, min: 3, max: "" }).texto).toBe("Normal");
    expect(estadoStock({ stock: 999, min: 3, max: null }).texto).toBe("Normal");
  });
  it("tonos", () => { expect(estadoStock({ stock: 0, min: 1, max: "" }).tono).toBe("peligro"); expect(estadoStock({ stock: 1, min: 1, max: "" }).tono).toBe("aviso"); });
});
