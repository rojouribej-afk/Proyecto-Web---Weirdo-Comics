const pad = (n) => String(n).padStart(2, "0");

export const dinero = (n) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n || 0);

export const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const num = (v) => (v === "" || v == null ? NaN : Number(v));

/** Clave local "YYYY-MM-DD" de una fecha (sin saltos por zona horaria). */
export const claveDia = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const diaISO = (dias = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return claveDia(d);
};
export const hoyISO = () => diaISO(0);

const aFecha = (s) => new Date(s.length === 10 ? `${s}T00:00:00` : s);
export const fechaCorta = (s) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(aFecha(s));
export const fechaHora = (s) =>
  new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(aFecha(s));
export const diaCorto = (s) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" }).format(aFecha(s));

export const idFmt = (prefijo, n, largo = 4) => `#${prefijo}-${String(n).padStart(largo, "0")}`;
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Descarga un CSV (con BOM para que Excel respete los acentos). */
export function descargarCSV(nombre, columnas, filas) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lineas = [columnas.map(esc).join(","), ...filas.map((f) => f.map(esc).join(","))];
  const blob = new Blob(["\ufeff" + lineas.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const esperar = (ms = 250) => new Promise((r) => setTimeout(r, ms));
export const esCorreo = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/** "Juan Pérez García" → "Juan Pérez" (así aparece en tablero y reportes). */
export const nombreCorto = (n = "") => n.split(" ").slice(0, 2).join(" ");

/** Estado de stock (CP-04): Agotado (rojo) / Crítico (ámbar) / Excedido (azul) / Normal (verde). */
export const estadoStock = (p) =>
  p.stock <= 0 ? { tono: "peligro", texto: "Agotado" }
  : p.stock <= p.min ? { tono: "aviso", texto: "Crítico" }
  : p.max !== "" && p.max != null && p.stock > p.max ? { tono: "info", texto: "Excedido" }
  : { tono: "ok", texto: "Normal" };
