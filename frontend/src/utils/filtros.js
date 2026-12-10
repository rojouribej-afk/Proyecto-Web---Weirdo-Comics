import { estadoStock } from "./format";

const incluye = (t, q) => (t ?? "").toLowerCase().includes(q);

export function filtrarProductos(productos, { q = "", categoria = "", stock = "", activo = "activos" } = {}) {
  const t = q.trim().toLowerCase();
  return productos.filter((p) =>
    (activo === "todos" ? true : activo === "activos" ? p.activo : !p.activo) &&
    (!t || [p.titulo, p.autor, p.isbn].some((x) => incluye(x, t))) &&
    (!categoria || String(p.categoriaId) === String(categoria)) &&
    (!stock || estadoStock(p).texto === stock));
}

export function filtrarProveedores(proveedores, pedidos, { q = "", estado = "", pedidosEnCurso = "" } = {}) {
  const t = q.trim().toLowerCase();
  const enCurso = new Set(pedidos.filter((x) => x.estado !== "Recibido").map((x) => x.proveedorId));
  return proveedores.filter((p) =>
    (!t || [p.empresa, p.direccion, p.email, p.rfc].some((x) => incluye(x, t))) &&
    (!estado || (estado === "activo") === p.activo) &&
    (!pedidosEnCurso || (pedidosEnCurso === "con") === enCurso.has(p.id)));
}

export function filtrarUsuarios(usuarios, { q = "", rol = "", estado = "" } = {}) {
  const t = q.trim().toLowerCase();
  return usuarios.filter((u) =>
    (!t || [u.nombre, u.correo, u.rol].some((x) => incluye(x, t))) &&
    (!rol || u.rol === rol) &&
    (!estado || (estado === "activo" ? u.activo : estado === "inactivo" ? !u.activo : u.requiereCambio)));
}
