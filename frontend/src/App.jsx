import { Link, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { Vacio } from "./components/ui";
import { RequiereRol, RequiereSesion, inicioDeRol, useAuth } from "./hooks/auth";
import { usePageTitle } from "./hooks/usePageTitle";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Productos from "./pages/Productos";
import Inventario from "./pages/Inventario";
import Proveedores from "./pages/Proveedores";
import Pedidos from "./pages/Pedidos";
import Ventas from "./pages/Ventas";
import Historial from "./pages/Historial";
import Reportes from "./pages/Reportes";
import Usuarios from "./pages/Usuarios";
import Configuracion from "./pages/Configuracion";

function NoEncontrada() {
  const { usuario } = useAuth();
  usePageTitle("Página no encontrada");
  return (
    <>
      <h2>Página no encontrada</h2>
      <Vacio titulo="Esta dirección no existe" accion={<Link className="btn btn-primario" to={inicioDeRol(usuario.rol)}>Ir al inicio</Link>}>
        Puede que el enlace esté mal escrito o que la página se haya movido.
      </Vacio>
    </>
  );
}

export default function App() {
  const { usuario } = useAuth();
  return (
    <Routes>
      <Route path="/" element={usuario ? <Navigate to={inicioDeRol(usuario.rol)} replace /> : <Login />} />
      <Route element={<RequiereSesion><Layout /></RequiereSesion>}>
        <Route path="/inicio" element={<RequiereRol seccion="inicio"><Dashboard /></RequiereRol>} />
        <Route path="/productos" element={<RequiereRol seccion="productos"><Productos /></RequiereRol>} />
        <Route path="/inventario" element={<RequiereRol seccion="inventario"><Inventario /></RequiereRol>} />
        <Route path="/proveedores" element={<RequiereRol seccion="proveedores"><Proveedores /></RequiereRol>} />
        <Route path="/pedidos" element={<RequiereRol seccion="pedidos"><Pedidos /></RequiereRol>} />
        <Route path="/ventas" element={<RequiereRol seccion="ventas"><Ventas /></RequiereRol>} />
        <Route path="/historial" element={<RequiereRol seccion="historial"><Historial /></RequiereRol>} />
        <Route path="/reportes" element={<RequiereRol seccion="reportes"><Reportes /></RequiereRol>} />
        <Route path="/usuarios" element={<RequiereRol seccion="usuarios"><Usuarios /></RequiereRol>} />
        <Route path="/configuracion" element={<Configuracion />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
