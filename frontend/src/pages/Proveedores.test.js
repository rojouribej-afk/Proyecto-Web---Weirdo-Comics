import { describe, expect, it } from "vitest";
import { validar } from "./Proveedores";

const ok = { empresa: "Panini", rfc: "PCM8501012A1", telefono: "5512345678", email: "a@b.mx", direccion: "" };
describe("validación de proveedores (CP-06 / CP-07)", () => {
  it("datos válidos sin errores", () => expect(validar(ok)).toEqual({}));
  it("campos obligatorios", () => {
    const e = validar({ empresa: "", rfc: "", telefono: "", email: "", direccion: "" });
    expect(Object.keys(e).sort()).toEqual(["email", "empresa", "rfc", "telefono"]);
  });
  it("RFC/CNT: 6 a 13 alfanuméricos sin espacios", () => {
    ["AB1", "AB 123456", "ABC-123456", "ABCDEFGHIJKLMN"].forEach((r) => expect(validar({ ...ok, rfc: r }).rfc).toBeTruthy());
    ["ABC123", "ABCDEFGHIJKLM"].forEach((r) => expect(validar({ ...ok, rfc: r }).rfc).toBeUndefined());
  });
  it("teléfono con al menos 10 dígitos (acepta formato con símbolos)", () => {
    expect(validar({ ...ok, telefono: "123456789" }).telefono).toBeTruthy();
    expect(validar({ ...ok, telefono: "(555) 123-4567" }).telefono).toBeUndefined();
  });
  it("correo con formato válido", () => { expect(validar({ ...ok, email: "malo" }).email).toBeTruthy(); });
  it("dirección máx. 200 caracteres", () => expect(validar({ ...ok, direccion: "x".repeat(201) }).direccion).toBeTruthy());
});
