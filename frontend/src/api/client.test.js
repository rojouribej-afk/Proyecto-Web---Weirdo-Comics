import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ErrorDeNegocio, onSesionExpirada } from "./client";

const resp = (status, cuerpo, headers = {}) => ({
  ok: status < 400, status, json: async () => { if (cuerpo === undefined) throw new Error("sin cuerpo"); return cuerpo; },
  headers: { get: (k) => headers[k] ?? null }, blob: async () => new Blob(["x"]),
});
let fetchMock;
beforeEach(() => { fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock); onSesionExpirada(() => {}); });
afterEach(() => vi.unstubAllGlobals());

describe("cliente API", () => {
  it("GET con parámetros: omite vacíos, envía cookies", async () => {
    fetchMock.mockResolvedValue(resp(200, { ok: true }));
    await api.get("/productos", { search: "bat", page: 2, vacio: "", nulo: null });
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/productos?search=bat&page=2");
    expect(opts).toMatchObject({ method: "GET", credentials: "include" });
  });
  it("POST envía JSON", async () => {
    fetchMock.mockResolvedValue(resp(201, { id: 1 }));
    await api.post("/productos", { titulo: "x" });
    const [, o] = fetchMock.mock.calls[0];
    expect(o.method).toBe("POST"); expect(o.headers["Content-Type"]).toBe("application/json"); expect(o.body).toBe('{"titulo":"x"}');
  });
  it("error de negocio: mensaje, campo mapeado y estado", async () => {
    fetchMock.mockResolvedValue(resp(409, { error: "Ya existe un producto con ese ISBN", field: "isbn_codigo", code: "isbn_duplicado" }));
    const e = await api.post("/productos", {}).catch((x) => x);
    expect(e).toBeInstanceOf(ErrorDeNegocio);
    expect(e.message).toMatch(/ISBN/); expect(e.campo).toBe("isbn"); expect(e.extra).toEqual({ estado: 409, codigo: "isbn_duplicado" });
  });
  it("error sin cuerpo JSON usa mensaje genérico", async () => {
    fetchMock.mockResolvedValue(resp(500, undefined));
    await expect(api.get("/x")).rejects.toThrow("Error 500 del servidor");
  });
  it("sin conexión: mensaje claro", async () => {
    fetchMock.mockRejectedValue(new TypeError("fail"));
    await expect(api.get("/x")).rejects.toThrow(/No se pudo conectar/);
  });
  it("401 dispara sesión expirada, salvo en login y /auth/me", async () => {
    const f = vi.fn(); onSesionExpirada(f);
    fetchMock.mockResolvedValue(resp(401, { error: "No autenticado" }));
    await api.get("/ventas").catch(() => {}); expect(f).toHaveBeenCalledTimes(1);
    await api.post("/auth/login", {}).catch(() => {}); await api.get("/auth/me").catch(() => {});
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("403 conserva el estado para la interfaz (cuenta inactiva / sin permiso)", async () => {
    fetchMock.mockResolvedValue(resp(403, { error: "Tu cuenta está inactiva" }));
    const e = await api.post("/auth/login", {}).catch((x) => x);
    expect(e.extra.estado).toBe(403);
  });
  it("archivo: nombre desde Content-Disposition", async () => {
    fetchMock.mockResolvedValue(resp(200, {}, { "Content-Disposition": 'attachment; filename="reporte_ventas_20261210.csv"' }));
    const a = await api.archivo("/reportes/exportar", { formato: "csv" });
    expect(a.nombre).toBe("reporte_ventas_20261210.csv"); expect(a.blob).toBeInstanceOf(Blob);
  });
  it("todas recorre las páginas", async () => {
    fetchMock.mockResolvedValueOnce(resp(200, { items: [1, 2], pagination: { page: 1, total_pages: 2 } }))
      .mockResolvedValueOnce(resp(200, { items: [3], pagination: { page: 2, total_pages: 2 } }));
    expect(await api.todas("/productos")).toEqual([1, 2, 3]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
