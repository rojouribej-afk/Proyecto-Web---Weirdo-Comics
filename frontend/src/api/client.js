/** Cliente HTTP del backend Flask (sesión por cookie, API /api/v1). */
export class ErrorDeNegocio extends Error {
  constructor(mensaje, campo, extra) {
    super(mensaje);
    this.campo = campo;
    this.extra = extra;
  }
}

const BASE = (import.meta.env.VITE_API_URL || "/api/v1").replace(/\/$/, "");

// Campos del backend → nombres de campo de los formularios
const CAMPOS = { isbn_codigo: "isbn", imagen_url: "imagen", autor_marca: "autor", email: "correo", id_rol: "rolId", fecha_inicio: "desde", password: "password", nombre: "empresa" };
let alExpirar = () => {};
export const onSesionExpirada = (fn) => { alExpirar = fn; };

function qs(params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.append(k, v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

async function pedir(metodo, ruta, { params, cuerpo, blob } = {}) {
  let resp;
  try {
    resp = await fetch(`${BASE}${ruta}${qs(params)}`, {
      method: metodo,
      credentials: "include",
      headers: cuerpo ? { "Content-Type": "application/json" } : undefined,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorDeNegocio("No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.");
  }
  if (!resp.ok) {
    let datos = {};
    try { datos = await resp.json(); } catch { /* sin cuerpo */ }
    if (resp.status === 401 && !ruta.startsWith("/auth/login") && !ruta.startsWith("/auth/me")) alExpirar();
    throw new ErrorDeNegocio(datos.error || `Error ${resp.status} del servidor`, CAMPOS[datos.field] ?? datos.field, { estado: resp.status, codigo: datos.code });
  }
  if (blob) {
    const cd = resp.headers.get("Content-Disposition") || "";
    return { blob: await resp.blob(), nombre: /filename="?([^"]+)"?/.exec(cd)?.[1] || "descarga" };
  }
  return resp.json();
}

export const api = {
  get: (ruta, params) => pedir("GET", ruta, { params }),
  post: (ruta, cuerpo) => pedir("POST", ruta, { cuerpo: cuerpo ?? {} }),
  put: (ruta, cuerpo) => pedir("PUT", ruta, { cuerpo }),
  patch: (ruta, cuerpo) => pedir("PATCH", ruta, { cuerpo: cuerpo ?? {} }),
  archivo: (ruta, params) => pedir("GET", ruta, { params, blob: true }),
  /** Recorre todas las páginas (50 por página, fijas en el backend). */
  async todas(ruta, params = {}, tope = 60) {
    const items = [];
    for (let pagina = 1; pagina <= tope; pagina++) {
      const r = await pedir("GET", ruta, { params: { ...params, page: pagina } });
      items.push(...r.items);
      if (pagina >= r.pagination.total_pages) break;
    }
    return items;
  },
};

/** Guarda un Blob como archivo descargado. */
export function guardarArchivo({ blob, nombre }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
