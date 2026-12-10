import { describe, expect, it } from "vitest";
import { filtrarProductos, filtrarProveedores, filtrarUsuarios } from "./filtros";

const productos = [
  { id: 1, titulo: "Batman", autor: "Miller", isbn: "B-1", categoriaId: 1, stock: 0, min: 2, max: 20, activo: true },
  { id: 2, titulo: "Watchmen", autor: "Moore", isbn: "W-2", categoriaId: 1, stock: 2, min: 2, max: 20, activo: true },
  { id: 3, titulo: "Figura Luffy", autor: "", isbn: "F-3", categoriaId: 4, stock: 40, min: 2, max: 20, activo: true },
  { id: 4, titulo: "Playera", autor: "", isbn: "P-4", categoriaId: 5, stock: 10, min: 2, max: "", activo: false },
];
describe("filtrarProductos", () => {
  const ids = (f) => filtrarProductos(productos, f).map((p) => p.id);
  it("por defecto solo activos", () => expect(ids({})).toEqual([1, 2, 3]));
  it("inactivos y todos", () => { expect(ids({ activo: "inactivos" })).toEqual([4]); expect(ids({ activo: "todos" })).toHaveLength(4); });
  it("texto en título, autor o ISBN", () => { expect(ids({ q: "moore" })).toEqual([2]); expect(ids({ q: "f-3" })).toEqual([3]); });
  it("categoría", () => expect(ids({ categoria: "1" })).toEqual([1, 2]));
  it("estado de stock", () => { expect(ids({ stock: "Agotado" })).toEqual([1]); expect(ids({ stock: "Crítico" })).toEqual([2]); expect(ids({ stock: "Excedido" })).toEqual([3]); });
  it("filtros combinados", () => expect(ids({ categoria: "1", stock: "Crítico", q: "watch" })).toEqual([2]));
});

const proveedores = [
  { id: 1, empresa: "Panini", direccion: "CDMX", email: "p@p.mx", rfc: "PAN123456", activo: true },
  { id: 2, empresa: "Kamite", direccion: "GDL", email: "k@k.mx", rfc: "KAM123456", activo: true },
  { id: 3, empresa: "Viejo", direccion: "", email: "v@v.mx", rfc: "VIE123456", activo: false },
];
const pedidos = [{ proveedorId: 1, estado: "Enviado" }, { proveedorId: 2, estado: "Recibido" }];
describe("filtrarProveedores", () => {
  const ids = (f) => filtrarProveedores(proveedores, pedidos, f).map((p) => p.id);
  it("sin filtros", () => expect(ids({})).toEqual([1, 2, 3]));
  it("texto (incluye RFC)", () => { expect(ids({ q: "kam123" })).toEqual([2]); expect(ids({ q: "cdmx" })).toEqual([1]); });
  it("estado", () => { expect(ids({ estado: "activo" })).toEqual([1, 2]); expect(ids({ estado: "inactivo" })).toEqual([3]); });
  it("pedidos en curso (Creado/Enviado)", () => { expect(ids({ pedidosEnCurso: "con" })).toEqual([1]); expect(ids({ pedidosEnCurso: "sin" })).toEqual([2, 3]); });
});

const usuarios = [
  { id: 1, nombre: "Admin", correo: "a@x.mx", rol: "Administrador", activo: true, requiereCambio: false },
  { id: 2, nombre: "Caja", correo: "c@x.mx", rol: "Cajero", activo: true, requiereCambio: true },
  { id: 3, nombre: "Temp", correo: "t@x.mx", rol: "Cajero", activo: false, requiereCambio: false },
];
describe("filtrarUsuarios", () => {
  const ids = (f) => filtrarUsuarios(usuarios, f).map((u) => u.id);
  it("rol", () => expect(ids({ rol: "Cajero" })).toEqual([2, 3]));
  it("estado", () => { expect(ids({ estado: "activo" })).toEqual([1, 2]); expect(ids({ estado: "inactivo" })).toEqual([3]); expect(ids({ estado: "cambio" })).toEqual([2]); });
  it("rol + estado + texto", () => { expect(ids({ rol: "Cajero", estado: "activo" })).toEqual([2]); expect(ids({ q: "admin" })).toEqual([1]); });
});
