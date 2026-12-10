import { useMemo, useState } from "react";
import Imagen from "../components/Imagen";
import { Plus } from "lucide-react";
import { DialogoSalida, Vistas, armarPasos } from "../components/Pasos";
import { Buscador, Campo, Filtro, Conteo, FiltroActivo, ResumenErrores, Tabla, Vacio } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { useAccion } from "../hooks/useAccion";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { useVistaEdicion } from "../hooks/useVistaEdicion";
import { useStore } from "../data/store";
import { dinero, estadoStock, idFmt, num } from "../utils/format";

const INICIAL = { categoriaId: "", titulo: "", autor: "", imagen: "", costo: "", precio: "", isbn: "", stock: "0", min: "3", max: "" };

export default function Productos() {
  usePageTitle("Productos");
  const { productos, categorias, crearProducto, editarProducto, setProductoActivo } = useStore();
  const { showToast } = useToast();
  const accion = useAccion();
  const vista = useVistaEdicion();
  const { editando } = vista;
  const [busqueda, setBusqueda] = useState("");

  const validar = (v) => {
    const e = {};
    const costo = num(v.costo);
    const precio = num(v.precio);
    if (!v.categoriaId) e.categoriaId = "Selecciona una categoría";
    if (!v.titulo.trim()) e.titulo = "Escribe el título o nombre del producto";
    if (v.costo === "" || !(costo >= 0)) e.costo = "Escribe el precio de costo (0 o más)";
    if (v.precio === "" || !(precio > 0)) e.precio = "Escribe el precio de venta";
    else if (costo >= 0 && !(precio > costo)) e.precio = `El precio de venta debe ser mayor al costo (${dinero(costo)})`;
    if (!v.isbn.trim()) e.isbn = "Escribe el ISBN o código del producto";
    if (v.imagen.trim() && !/^https?:\/\//i.test(v.imagen.trim())) e.imagen = "La URL de la imagen debe iniciar con http:// o https://";
    if (!(Number.isInteger(num(v.min)) && num(v.min) >= 0)) e.min = "El stock mínimo debe ser un entero, 0 o más";
    if (v.max !== "" && !(Number.isInteger(num(v.max)) && num(v.max) >= num(v.min))) e.max = "El stock máximo debe ser un entero igual o mayor al mínimo";
    if (!editando && !(Number.isInteger(num(v.stock)) && num(v.stock) >= 0)) e.stock = "El stock inicial debe ser un número entero, 0 o más";
    return e;
  };
  const f = useForm(INICIAL, validar);
  const nav = vista.con(f, "titulo");

  const guardar = f.enviar(async (v) => {
    const r = await accion(
      {
        cargando: ["Guardando producto…", "Por favor espera"],
        exito: (p) => ({ titulo: editando ? "Cambios guardados" : "Producto guardado", mensaje: `${p.titulo} (${idFmt("P", p.id)})` }),
        error: (err) => ({ titulo: "No se pudo guardar el producto", mensaje: err.campo ? `${err.message} Corrígelo en el campo marcado.` : err.message }),
      },
      () => (editando ? editarProducto(editando, v) : crearProducto(v))
    );
    if (r.ok) nav.terminar();
    else if (r.error.campo) f.errorDeServidor(r.error.campo, r.error.message);
  });

  const empezarEdicion = (p) =>
    nav.editar(p.id, {
      categoriaId: String(p.categoriaId), titulo: p.titulo, autor: p.autor, imagen: p.imagen, costo: String(p.costo),
      precio: String(p.precio), isbn: p.isbn, stock: String(p.stock), min: String(p.min), max: p.max === "" ? "" : String(p.max),
    });

  // "Eliminar" es una baja lógica (el producto conserva su historial) y se puede deshacer
  const eliminar = async (p) => {
    const r = await accion(
      { cargando: ["Eliminando producto…", "Por favor espera"], exito: { titulo: "Producto eliminado", mensaje: p.titulo }, error: (err) => ({ titulo: "No se pudo eliminar", mensaje: err.message }) },
      () => setProductoActivo(p.id, false)
    );
    if (r.ok) {
      showToast("success", "Producto eliminado", p.titulo, {
        action: {
          label: "Deshacer",
          onClick: async () => {
            try { await setProductoActivo(p.id, true); showToast("info", "Producto restaurado", `${p.titulo} volvió al catálogo.`); }
            catch (err) { showToast("error", "No se pudo restaurar", err.message); }
          },
        },
      });
    }
  };

  const [fCat, setFCat] = useState("");
  const [fStock, setFStock] = useState("");
  const [fActivo, setFActivo] = useState("activos");
  const visibles = useMemo(() => productos.filter((p) => (fActivo === "todos" ? true : fActivo === "activos" ? p.activo : !p.activo)), [productos, fActivo]);
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return visibles.filter((p) =>
      (!q || [p.titulo, p.autor, p.isbn].some((t) => (t ?? "").toLowerCase().includes(q))) &&
      (!fCat || String(p.categoriaId) === fCat) &&
      (!fStock || estadoStock(p).texto === fStock));
  }, [visibles, busqueda, fCat, fStock]);

  const columnas = [
    { clave: "id", etiqueta: "ID", prioridad: "ter", nowrap: true, render: (p) => idFmt("P", p.id) },
    { clave: "categoria", etiqueta: "Categoría", prioridad: "ter", render: (p) => <>{p.categoria}<span className="sub">{p.tipo}</span></> },
    { clave: "titulo", etiqueta: "Título", render: (p) => <span className="celda-producto"><Imagen src={p.imagen} alt={p.titulo} tam="sm" /><span>{p.titulo}<span className="sub">{[p.autor, p.isbn].filter(Boolean).join(" · ")}</span></span></span> },
    { clave: "precio", etiqueta: "Precio Venta", num: true, render: (p) => dinero(p.precio) },
    { clave: "stock", etiqueta: "Stock", num: true },
    { clave: "acciones", etiqueta: "Acciones", render: (p) => (
      <div className="acciones-fila">
        <button type="button" className="btn btn-sm btn-primario" aria-label={`Editar ${p.titulo}`} onClick={() => empezarEdicion(p)}>Editar</button>
        {p.activo
          ? <button type="button" className="btn btn-sm btn-peligro" aria-label={`Eliminar ${p.titulo}`} onClick={() => eliminar(p)}>Eliminar</button>
          : <button type="button" className="btn btn-sm btn-secundario" aria-label={`Restaurar ${p.titulo}`} onClick={() => setProductoActivo(p.id, true)}>Restaurar</button>}
      </div>
    ) },
  ];

  const pasos = armarPasos({
    detalleLista: `Catálogo · ${visibles.length} productos`, nuevo: "Nuevo Producto",
    editando, detalleEdicion: `Producto ${idFmt("P", editando ?? 0)}`, sucio: f.sucio,
  });

  return (
    <>
      <h2>Gestión de Productos</h2>
      <Vistas etiqueta="Vistas de productos" pasos={pasos} actual={vista.paso} onIr={nav.ir} panelRef={vista.panelRef}>
        {vista.paso === "catalogo" ? (
          <section aria-labelledby="t-lista">
            <div className="panel__cabecera">
              <h3 id="t-lista">Catálogo de productos</h3>
              <button type="button" className="btn btn-primario" onClick={nav.nuevo}><Plus size={16} aria-hidden="true" /> Nuevo Producto</button>
            </div>
            <Buscador etiqueta="Buscar por título, autor o ISBN" placeholder="Buscar por título, autor o ISBN..." valor={busqueda} onCambio={setBusqueda} boton="Filtrar" tonoBoton="secundario" />
            <div className="filtros">
              <Filtro id="f-cat" etiqueta="Categoría" valor={fCat} onCambio={setFCat} opciones={[["", "Todas"], ...categorias.map((c) => [String(c.id_categoria), c.nombre])]} />
              <Filtro id="f-stock" etiqueta="Estado de stock" valor={fStock} onCambio={setFStock} opciones={[["", "Todos"], ["Agotado", "Agotado"], ["Crítico", "Crítico"], ["Excedido", "Excedido"], ["Normal", "Normal"]]} />
              <Filtro id="f-activo" etiqueta="Estado" valor={fActivo} onCambio={setFActivo} opciones={[["activos", "Activos"], ["inactivos", "Inactivos (eliminados)"], ["todos", "Todos"]]} />
              {(fCat || fStock || fActivo !== "activos") && <button type="button" className="btn btn-secundario" onClick={() => { setFCat(""); setFStock(""); setFActivo("activos"); }}>Limpiar filtros</button>}
            </div>
            {busqueda && <div className="etiquetas"><FiltroActivo etiquetaQuitar="Quitar búsqueda" onQuitar={() => setBusqueda("")}>Búsqueda: “{busqueda}”</FiltroActivo></div>}
            <Conteo mostrados={filtrados.length} total={visibles.length} singular="producto" plural="productos" />
            <Tabla
              titulo="Catálogo de productos" nombre="productos" clavePagina={`${busqueda}|${fCat}|${fStock}|${fActivo}`} columnas={columnas} filas={filtrados}
              vacio={visibles.length === 0
                ? <Vacio titulo="Aún no hay productos" accion={<button type="button" className="btn btn-primario" onClick={nav.nuevo}>Nuevo Producto</button>}>Agrega el primero para verlo aquí.</Vacio>
                : <Vacio titulo={`Sin resultados para “${busqueda}”`} accion={<button type="button" className="btn btn-secundario" onClick={() => setBusqueda("")}>Borrar búsqueda</button>}>Revisa la ortografía o busca por ISBN.</Vacio>}
            />
          </section>
        ) : (
          <form className="nuevo" onSubmit={guardar} noValidate aria-labelledby="t-form">
            <h3 id="t-form">{editando ? `Editar Producto ${idFmt("P", editando)}` : "Nuevo Producto"}</h3>
            <ResumenErrores f={f} />
            <div className="grid-form">
              <Campo f={f} name="categoriaId" label="Categoría" as="select">
                <option value="">Selecciona…</option>
                {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre} ({c.tipo})</option>)}
              </Campo>
              <Campo f={f} name="titulo" label="Título/Nombre" placeholder="Nombre del producto" autoComplete="off" />
              <Campo f={f} name="autor" label="Autor/Marca" opcional placeholder="Autor o marca" autoComplete="off" />
              <Campo f={f} name="costo" label="Precio Costo" type="number" step="0.01" min="0" inputMode="decimal" placeholder="0.00" />
              <Campo f={f} name="precio" label="Precio Venta" type="number" step="0.01" min="0" inputMode="decimal" placeholder="0.00" />
              <Campo f={f} name="isbn" label="ISBN/Código" placeholder="ISBN o código" autoComplete="off" />
              <Campo f={f} name="stock" label={editando ? "Stock actual" : "Stock Inicial"} type="number" min="0" step="1" inputMode="numeric"
                readOnly={!!editando} ayuda={editando ? "Las existencias se ajustan desde Inventario." : undefined} />
              <Campo f={f} name="min" label="Stock mínimo" type="number" min="0" step="1" inputMode="numeric" ayuda="Debajo de este nivel el producto se marca como Crítico." />
              <Campo f={f} name="max" label="Stock máximo" opcional type="number" min="0" step="1" inputMode="numeric" ayuda="Por encima de este nivel el producto se marca como Excedido." />
              <Campo f={f} name="imagen" label="URL de imagen" opcional type="url" className="completo" placeholder="https://…/portada.jpg" autoComplete="off" ayuda="Se muestra en catálogo, ventas e inventario. Si falla la carga, se usa un respaldo." />
              <div className="completo vista-previa-imagen">
                <Imagen src={f.valores.imagen.trim()} alt={f.valores.titulo || "Vista previa"} tam="lg" />
              </div>
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn btn-primario">{editando ? "Guardar Cambios" : "Guardar Producto"}</button>
              <button type="button" className="btn btn-secundario" onClick={nav.cancelar}>Cancelar</button>
            </div>
          </form>
        )}
      </Vistas>
      <DialogoSalida vista={vista} nav={nav} texto={`Tienes datos sin guardar${editando ? ` en ${idFmt("P", editando)}` : ""}. Si sales ahora, se perderán.`} />
    </>
  );
}
