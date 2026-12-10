import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../api/client", () => ({ api: { get: vi.fn(), post: vi.fn() }, onSesionExpirada: vi.fn() }));
import { api } from "../api/client";
import { ACCESO, AuthProvider, RequiereRol, RequiereSesion, inicioDeRol, puedeVer } from "./auth";

const SECCIONES = ["inicio", "productos", "inventario", "proveedores", "pedidos", "ventas", "historial", "reportes", "usuarios", "configuracion"];

describe("matriz de acceso por rol (CP-20)", () => {
  it("Administrador ve todo", () => SECCIONES.forEach((s) => expect(puedeVer("Administrador", s)).toBe(true)));
  it("Dashboard y Reportes son exclusivos del Administrador", () => {
    ["Cajero", "Encargado de Almacén"].forEach((r) => { expect(puedeVer(r, "inicio")).toBe(false); expect(puedeVer(r, "reportes")).toBe(false); expect(puedeVer(r, "usuarios")).toBe(false); });
  });
  it("Cajero: ventas, historial y configuración", () => expect(ACCESO.Cajero).toEqual(["ventas", "historial", "configuracion"]));
  it("Almacén: productos, inventario, proveedores, pedidos y configuración", () => {
    expect(ACCESO["Encargado de Almacén"]).toEqual(["productos", "inventario", "proveedores", "pedidos", "configuracion"]);
    expect(puedeVer("Encargado de Almacén", "historial")).toBe(false); expect(puedeVer("Encargado de Almacén", "ventas")).toBe(false);
  });
  it("rol desconocido no ve nada", () => expect(puedeVer("Otro", "ventas")).toBe(false));
  it("pantalla de inicio por rol", () => {
    expect(inicioDeRol("Administrador")).toBe("/inicio"); expect(inicioDeRol("Cajero")).toBe("/ventas"); expect(inicioDeRol("Encargado de Almacén")).toBe("/productos");
  });
});

const usuarioApi = (rol) => ({ user: { id_usuario: 1, nombre: "U", email: "u@x.mx", rol, requiere_cambio_clave: 0 } });
function app(rol, ruta) {
  api.get.mockImplementation((r) => (rol ? Promise.resolve(usuarioApi(rol)) : Promise.reject(new Error("401"))));
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/" element={<p>LOGIN</p>} />
          <Route element={<RequiereSesion><Outlet /></RequiereSesion>}>
            <Route path="/inicio" element={<RequiereRol seccion="inicio"><p>DASHBOARD</p></RequiereRol>} />
            <Route path="/reportes" element={<RequiereRol seccion="reportes"><p>REPORTES</p></RequiereRol>} />
            <Route path="/ventas" element={<RequiereRol seccion="ventas"><p>VENTAS</p></RequiereRol>} />
            <Route path="/productos" element={<RequiereRol seccion="productos"><p>PRODUCTOS</p></RequiereRol>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}
beforeEach(() => vi.clearAllMocks());

describe("guardas de ruta", () => {
  it("sin sesión redirige al login", async () => { app(null, "/inicio"); expect(await screen.findByText("LOGIN")).toBeInTheDocument(); });
  it("Administrador entra al Dashboard", async () => { app("Administrador", "/inicio"); expect(await screen.findByText("DASHBOARD")).toBeInTheDocument(); });
  it("Cajero en /inicio termina en su pantalla (Ventas), sin ver el Dashboard", async () => {
    app("Cajero", "/inicio"); expect(await screen.findByText("VENTAS")).toBeInTheDocument(); expect(screen.queryByText("DASHBOARD")).toBeNull();
  });
  it("Almacén en /reportes termina en Productos", async () => {
    app("Encargado de Almacén", "/reportes"); expect(await screen.findByText("PRODUCTOS")).toBeInTheDocument(); expect(screen.queryByText("REPORTES")).toBeNull();
  });
  it("Cajero no entra a Productos por URL directa", async () => {
    app("Cajero", "/productos"); await waitFor(() => expect(screen.getByText("VENTAS")).toBeInTheDocument());
  });
});
