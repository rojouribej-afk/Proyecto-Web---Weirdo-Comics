import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { BarChart3, Boxes, ClipboardList, History, Home, LogOut, Menu, Package, Settings, ShoppingCart, Truck, Users, X } from "lucide-react";
import { puedeVer, useAuth } from "../hooks/auth";
import { useToast } from "./Toast/toastContext";

const MENU = [
  { a: "/inicio", t: "Inicio", Icono: Home },
  { a: "/productos", t: "Productos", Icono: Package },
  { a: "/inventario", t: "Inventario", Icono: Boxes },
  { a: "/proveedores", t: "Proveedores", Icono: Truck },
  { a: "/pedidos", t: "Pedidos", Icono: ClipboardList },
  { a: "/ventas", t: "Ventas", Icono: ShoppingCart },
  { a: "/historial", t: "Historial de ventas", Icono: History },
  { a: "/reportes", t: "Reportes", Icono: BarChart3 },
  { a: "/usuarios", t: "Usuarios", Icono: Users },
  { a: "/configuracion", t: "Configuración", Icono: Settings },
];

export default function Layout() {
  const { usuario, salir } = useAuth();
  const { showToast } = useToast();
  const navegar = useNavigate();
  const { pathname, state } = useLocation();
  const [abierto, setAbierto] = useState(false);

  // Al cambiar de pantalla: cierra el menú móvil y lleva el foco al contenido
  useEffect(() => {
    setAbierto(false);
    document.getElementById("contenido")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  // Acceso denegado por rol (re2): se explica en lugar de redirigir en silencio
  useEffect(() => {
    if (state?.denegado) showToast("error", "Acceso no permitido", `Tu rol (${usuario.rol}) no tiene acceso a ${state.denegado}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Contraseña temporal: se invita a cambiarla (CU-9)
  useEffect(() => {
    if (usuario.requiereCambio) showToast("info", "Contraseña temporal", "Cámbiala desde Configuración para proteger tu cuenta.", { action: { label: "Ir a Configuración", onClick: () => navegar("/configuracion") } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario.id]);

  const cerrarSesion = async () => {
    await salir();
    navegar("/");
    showToast("info", "Sesión cerrada", "Vuelve a iniciar sesión para continuar.");
  };

  return (
    <>
      <a className="saltar" href="#contenido" onClick={(e) => { e.preventDefault(); document.getElementById("contenido")?.focus(); }}>
        Saltar al contenido
      </a>
      <header className="topbar">
        <div className="marca">
          <button type="button" className="topbar__menu" aria-expanded={abierto} aria-controls="menu-principal"
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"} onClick={() => setAbierto(!abierto)}>
            {abierto ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
          <span>WEIRDO COMICS</span>
          <span className="marca__sub">Sistema de Gestión</span>
        </div>
        <div className="sesion">
          <span>Bienvenido, {usuario.nombre} · <small>{usuario.rol}</small></span>
          <button type="button" className="sesion__salir" onClick={cerrarSesion}>
            <LogOut size={14} aria-hidden="true" /> Cerrar Sesión
          </button>
        </div>
      </header>

      <div className="layout">
        <nav aria-label="Principal" id="menu-principal" className={abierto ? "menu-nav abierto" : "menu-nav"}>
          <ul className="menu">
            {MENU.filter(({ a }) => puedeVer(usuario.rol, a.slice(1))).map(({ a, t, Icono }) => (
              <li key={a}>
                <NavLink to={a}>
                  <Icono size={16} aria-hidden="true" />
                  {t}
                </NavLink>
              </li>
            ))}
            <li>
              <button type="button" onClick={cerrarSesion}>
                <LogOut size={16} aria-hidden="true" />
                Salir
              </button>
            </li>
          </ul>
        </nav>
        <main className="contenido" id="contenido" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </>
  );
}
