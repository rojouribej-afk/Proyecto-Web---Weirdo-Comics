import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { api, onSesionExpirada } from "../api/client";

const AuthContext = createContext(null);

/** Menú y acceso por rol (re2: Reportes solo Administrador). El backend valida lo mismo con 403. */
export const ACCESO = {
  Administrador: ["inicio", "productos", "inventario", "proveedores", "pedidos", "ventas", "historial", "reportes", "usuarios", "configuracion"],
  Cajero: ["ventas", "historial", "configuracion"],
  "Encargado de Almacén": ["productos", "inventario", "proveedores", "pedidos", "configuracion"],
};
export const puedeVer = (rol, seccion) => (ACCESO[rol] ?? []).includes(seccion);
/** Pantalla de entrada por rol: Dashboard y Reportes son exclusivos de Administrador. */
export const inicioDeRol = (rol) => (rol === "Administrador" ? "/inicio" : rol === "Cajero" ? "/ventas" : "/productos");

const aUsuario = (u) => ({ id: u.id_usuario, nombre: u.nombre, correo: u.email, rol: u.rol, requiereCambio: !!u.requiere_cambio_clave });

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  // Restaura la sesión (cookie) al recargar la página
  useEffect(() => {
    api.get("/auth/me").then((r) => setUsuario(aUsuario(r.user))).catch(() => {}).finally(() => setCargando(false));
    onSesionExpirada(() => setUsuario(null));
  }, []);

  const entrar = useCallback(async (correo, password) => {
    const r = await api.post("/auth/login", { email: correo, password });
    const u = aUsuario(r.user);
    setUsuario(u);
    return u;
  }, []);
  const salir = useCallback(async () => {
    try { await api.post("/auth/logout"); } catch { /* la sesión local se cierra igual */ }
    setUsuario(null);
  }, []);
  const claveCambiada = useCallback(() => setUsuario((u) => (u ? { ...u, requiereCambio: false } : u)), []);

  const valor = useMemo(() => ({ usuario, cargando, entrar, salir, claveCambiada }), [usuario, cargando, entrar, salir, claveCambiada]);
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export function RequiereSesion({ children }) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();
  if (cargando) return <p className="nota" role="status">Cargando sesión…</p>;
  if (!usuario) return <Navigate to="/" replace state={{ desde: ubicacion.pathname }} />;
  return children;
}

/** Bloquea rutas por rol: redirige al inicio. */
export function RequiereRol({ seccion, children }) {
  const { usuario } = useAuth();
  if (!puedeVer(usuario.rol, seccion)) return <Navigate to={inicioDeRol(usuario.rol)} replace state={seccion === "inicio" ? undefined : { denegado: seccion }} />;
  return children;
}
