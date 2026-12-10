import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ErrorDeNegocio } from "../api/client";
import { useAuth } from "../hooks/auth";

export { ErrorDeNegocio };

const StoreContext = createContext(null);

/* ───── Adaptadores backend → modelo de la UI ───── */
const aProducto = (p) => ({
  id: p.id_producto, categoriaId: p.id_categoria, categoria: p.categoria, tipo: p.tipo_categoria,
  titulo: p.titulo, autor: p.autor_marca ?? "", isbn: p.isbn_codigo ?? "", imagen: p.imagen_url ?? "",
  costo: Number(p.costo), precio: Number(p.precio), stock: p.stock, min: p.stock_minimo, max: p.stock_maximo ?? "", activo: !!p.activo,
});
const aProveedor = (p) => ({ id: p.id_proveedor, empresa: p.nombre, rfc: p.rfc ?? "", telefono: p.telefono ?? "", email: p.email ?? "", direccion: p.direccion ?? "", activo: !!p.activo });
const aPedido = (p) => ({
  id: p.id_pedido, proveedorId: p.id_proveedor, proveedor: p.proveedor, usuario: p.usuario,
  fecha: p.fecha, estado: p.estado, entrega: p.fecha_entrega_esperada ?? "", recepcion: p.fecha_recepcion ?? "", total: Number(p.total_estimado ?? 0),
});
const aVenta = (v) => ({
  id: v.id_venta, folio: v.folio, fecha: v.fecha, cajero: v.cajero, pago: v.forma_pago,
  subtotal: Number(v.subtotal), descuento: Number(v.descuento), impuestos: Number(v.impuestos),
  total: Number(v.total), monto: Number(v.monto_pagado), cambio: Number(v.cambio ?? 0), articulos: Number(v.articulos ?? 0),
});
const aUsuarioLista = (u) => ({ id: u.id_usuario, nombre: u.nombre, correo: u.email, rol: u.rol, rolId: u.id_rol, activo: !!u.activo, requiereCambio: !!u.requiere_cambio_clave });
const aTicket = (r) => ({
  ...r.ticket, items: r.items.map((i) => ({ productoId: i.id_producto, titulo: i.titulo, imagen: i.imagen_url, tipo: i.tipo_categoria, cantidad: i.cantidad, precio: i.precio_unitario, subtotal: i.subtotal })),
  pagos: r.pagos,
});

export function StoreProvider({ children }) {
  const { usuario } = useAuth();
  const rol = usuario?.rol;
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(null);

  const cargar = useMemo(() => ({
    productos: async () => setProductos((await api.todas("/productos")).map(aProducto)),
    categorias: async () => setCategorias((await api.get("/productos/categorias")).items),
    proveedores: async () => setProveedores((await api.todas("/proveedores", { solo_activos: "false" })).map(aProveedor)),
    pedidos: async () => setPedidos((await api.todas("/pedidos")).map(aPedido)),
    usuarios: async () => setUsuarios((await api.todas("/auth/usuarios")).map(aUsuarioLista)),
    roles: async () => setRoles((await api.get("/auth/roles")).items),
    ventas: async () => setVentas((await api.todas("/ventas")).map(aVenta)),
  }), []);

  const recargar = useCallback(async (...claves) => {
    await Promise.all(claves.map((k) => cargar[k]()));
  }, [cargar]);

  // Carga inicial según el rol (evita pedir recursos que el backend rechazaría con 403)
  useEffect(() => {
    if (!rol) {
      setProductos([]); setProveedores([]); setPedidos([]); setUsuarios([]); setVentas([]);
      return;
    }
    const claves = ["productos", "categorias"];
    if (rol === "Administrador" || rol === "Encargado de Almacén") claves.push("proveedores", "pedidos");
    if (rol === "Administrador" || rol === "Cajero") claves.push("ventas");
    if (rol === "Administrador") claves.push("usuarios", "roles");
    setCargando(true);
    setErrorCarga(null);
    recargar(...claves).catch((e) => setErrorCarga(e.message)).finally(() => setCargando(false));
  }, [rol, recargar]);

  const acciones = useMemo(() => {
    const cuerpoProducto = (v) => ({
      id_categoria: Number(v.categoriaId), titulo: v.titulo.trim(), autor_marca: v.autor.trim(), isbn_codigo: v.isbn.trim(),
      imagen_url: v.imagen.trim(), costo: Number(v.costo), precio: Number(v.precio), stock_minimo: Number(v.min), stock_maximo: v.max === "" || v.max == null ? null : Number(v.max),
    });
    const cuerpoProveedor = (v) => ({ nombre: v.empresa.trim(), rfc: v.rfc.trim().toUpperCase(), telefono: v.telefono.trim(), email: v.email.trim().toLowerCase(), direccion: v.direccion.trim() });

    return {
      recargar,
      /* Productos */
      async crearProducto(v) {
        const r = await api.post("/productos", { ...cuerpoProducto(v), stock: Number(v.stock) || 0 });
        await cargar.productos();
        return { id: r.id_producto, titulo: v.titulo.trim() };
      },
      async editarProducto(id, v) {
        await api.put(`/productos/${id}`, cuerpoProducto(v));
        await cargar.productos();
        return { id, titulo: v.titulo.trim() };
      },
      async setProductoActivo(id, activo) {
        if (activo) await api.put(`/productos/${id}`, { activo: 1 });
        else await api.patch(`/productos/${id}/desactivar`);
        await cargar.productos();
      },
      /** Entrada / Salida / Ajuste (sp_ajustar_inventario) */
      async ajustarInventario({ productoId, tipo, cantidad, motivo }) {
        await api.post("/inventario/ajustes", { id_producto: productoId, tipo, cantidad: Number(cantidad), motivo });
        await cargar.productos();
      },
      kardex: async (productoId) => (await api.get("/productos/kardex", productoId ? { id_producto: productoId } : {})).items,

      /* Proveedores */
      async crearProveedor(v) {
        const r = await api.post("/proveedores", cuerpoProveedor(v));
        await cargar.proveedores();
        return { id: r.id_proveedor, empresa: v.empresa.trim() };
      },
      async editarProveedor(id, v) {
        await api.put(`/proveedores/${id}`, cuerpoProveedor(v));
        await cargar.proveedores();
        return { id, empresa: v.empresa.trim() };
      },
      /** Baja por sp_desactivar_proveedor (RN-012): falla si hay pedidos Creado/Enviado */
      async setProveedorActivo(id, activo) {
        if (activo) await api.put(`/proveedores/${id}`, { activo: 1 });
        else await api.patch(`/proveedores/${id}/desactivar`);
        await cargar.proveedores();
      },

      /* Pedidos de compra (varias líneas) */
      async crearPedido({ proveedorId, lineas, entrega, observaciones }) {
        const r = await api.post("/pedidos", {
          id_proveedor: Number(proveedorId), fecha_entrega_esperada: entrega || null, observaciones: observaciones || null,
          detalles: lineas.map((l) => ({ id_producto: Number(l.productoId), cantidad: Number(l.cantidad), costo_unitario: Number(l.costo) })),
        });
        await cargar.pedidos();
        return { id: r.id_pedido };
      },
      detallePedido: async (id) => (await api.get(`/pedidos/${id}/detalle`)).items,
      comprobantePedido: async (id) => (await api.get(`/pedidos/${id}/ticket`)).comprobante,
      async enviarPedido(id) { await api.patch(`/pedidos/${id}/enviar`); await cargar.pedidos(); },
      async recibirPedido(id) { await api.post(`/pedidos/${id}/recibir`); await Promise.all([cargar.pedidos(), cargar.productos()]); },

      /* Ventas y tickets */
      async registrarVenta({ items, pago, monto, pagos }) {
        const cuerpo = { forma_pago: pago, detalles: items.map((i) => ({ id_producto: i.productoId, cantidad: i.cantidad })) };
        if (pago === "Mixto") cuerpo.pagos = pagos.map((p) => ({ forma_pago: p.forma, monto: Number(p.monto) }));
        else cuerpo.monto_pagado = Number(monto);
        const r = await api.post("/ventas", cuerpo);
        await Promise.all([cargar.productos(), cargar.ventas()]);
        return r.ticket; // { folio, subtotal, descuento, impuestos, total, monto_pagado, cambio }
      },
      ticket: async (folio) => aTicket(await api.get(`/ventas/ticket/${encodeURIComponent(folio)}`)),

      /* Usuarios */
      async crearUsuario(v) {
        const r = await api.post("/auth/usuarios", { nombre: v.nombre.trim(), email: v.correo.trim().toLowerCase(), password: v.password, id_rol: Number(v.rolId) });
        await cargar.usuarios();
        return { id: r.id_usuario, nombre: v.nombre.trim() };
      },
      async editarUsuario(id, v) {
        await api.put(`/auth/usuarios/${id}`, { nombre: v.nombre.trim(), id_rol: Number(v.rolId) });
        await cargar.usuarios();
        return { id, nombre: v.nombre.trim() };
      },
      /** Baja por sp_desactivar_usuario (no permite el último administrador activo) */
      async setUsuarioActivo(id, activo) {
        if (activo) await api.put(`/auth/usuarios/${id}`, { activo: 1 });
        else await api.patch(`/auth/usuarios/${id}/desactivar`);
        await cargar.usuarios();
      },
      cambiarClave: (actual, nueva) => api.post("/auth/cambiar-clave", { password_actual: actual, password_nueva: nueva }),

      /* Tablero y reportes (el Dashboard pide su propio resumen) */
      dashboard: () => api.get("/dashboard"),
      reporte: (filtros, pagina = 1) => api.get("/reportes/resumen", { ...filtros, page: pagina }),
    };
  }, [cargar, recargar]);

  const valor = useMemo(
    () => ({ productos, categorias, proveedores, pedidos, usuarios, roles, ventas, cargando, errorCarga, ...acciones }),
    [productos, categorias, proveedores, pedidos, usuarios, roles, ventas, cargando, errorCarga, acciones]
  );
  return <StoreContext.Provider value={valor}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore debe usarse dentro de StoreProvider");
  return ctx;
}
