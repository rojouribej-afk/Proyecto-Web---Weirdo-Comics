import { useMemo, useState } from "react";
import { History, SlidersHorizontal } from "lucide-react";
import Imagen from "../components/Imagen";
import { BotonesExportar, VistaPreviaPDF } from "../components/Exportar";
import { DialogoSalida, Vistas, armarPasos } from "../components/Pasos";
import { Buscador, Campo, Conteo, Estado, FiltroActivo, ResumenErrores, Tabla, Vacio } from "../components/ui";
import { api, guardarArchivo } from "../api/client";
import { useAccion } from "../hooks/useAccion";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { useVistaEdicion } from "../hooks/useVistaEdicion";
import { useStore } from "../data/store";
import { estadoStock, fechaHora, num } from "../utils/format";

export default function Inventario() {
  usePageTitle("Inventario");
  const { productos, ajustarInventario, kardex } = useStore();
  const accion = useAccion();
  const vista = useVistaEdicion();
  const activos = productos.filter((p) => p.activo);
  const [busqueda, setBusqueda] = useState("");
  const [soloBajo, setSoloBajo] = useState(false);
  const [pdf, setPdf] = useState(false);
  const [mov, setMov] = useState(null); // { producto, filas }

  const inicial = { productoId: String(activos[0]?.id ?? ""), tipo: "Entrada", cantidad: "", motivo: "" };
  const producto = (id) => productos.find((p) => p.id === Number(id));

  const validar = (v) => {
    const e = {};
    const p = producto(v.productoId);
    const n = num(v.cantidad);
    const min = v.tipo === "Corrección" ? 0 : 1;
    if (!p) e.productoId = "Elige el producto que vas a ajustar";
    if (v.cantidad === "" || !Number.isInteger(n) || n < min)
      e.cantidad = v.tipo === "Corrección" ? "Escribe las existencias correctas (entero, 0 o más)" : "Escribe una cantidad entera de 1 o más";
    else if (v.tipo === "Salida" && p && n > p.stock) e.cantidad = `Solo hay ${p.stock} en existencia; la salida no puede ser mayor`;
    else if (v.tipo === "Corrección" && p && n === p.stock) e.cantidad = "Las existencias ya son esas; no hay nada que corregir";
    if (v.motivo.trim().length < 3) e.motivo = "Escribe el motivo del ajuste (por ejemplo, “conteo físico”)";
    return e;
  };
  const f = useForm(inicial, validar);
  const nav = vista.con(f, "cantidad");

  const sel = producto(f.valores.productoId);
  const n = num(f.valores.cantidad);
  const despues = !sel || !Number.isInteger(n) ? null
    : f.valores.tipo === "Entrada" ? sel.stock + n
    : f.valores.tipo === "Salida" ? sel.stock - n
    : n;

  const aplicar = f.enviar(async (v) => {
    const p = producto(v.productoId);
    const antes = p.stock;
    const cant = Number(v.cantidad);
    // Corrección: se registra como Ajuste (si sube) o Salida (si baja) en el kardex
    const peticion = v.tipo === "Corrección"
      ? { productoId: p.id, tipo: cant > antes ? "Ajuste" : "Salida", cantidad: Math.abs(cant - antes), motivo: `Corrección de existencias: ${v.motivo.trim()}` }
      : { productoId: p.id, tipo: v.tipo, cantidad: cant, motivo: v.motivo.trim() };
    const r = await accion(
      {
        cargando: ["Aplicando ajuste…", "Por favor espera"],
        exito: { titulo: "Ajuste aplicado", mensaje: `${p.titulo}: de ${antes} a ${despues} en existencia` },
        error: (err) => ({ titulo: "No se pudo aplicar el ajuste", mensaje: err.message }),
      },
      () => ajustarInventario(peticion)
    );
    if (r.ok) nav.terminar();
  });

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return activos.filter((p) => (!q || p.titulo.toLowerCase().includes(q) || p.isbn.toLowerCase().includes(q)) && (!soloBajo || p.stock <= p.min));
  }, [activos, busqueda, soloBajo]);

  const exportar = (formato) =>
    accion(
      {
        cargando: [`Exportando inventario (${formato.toUpperCase()})…`, "Preparando el archivo"],
        exito: (nombre) => ({ titulo: "Inventario exportado", mensaje: nombre }),
        error: (err) => ({ titulo: "No se pudo exportar", mensaje: err.message }),
      },
      async () => { const a = await api.archivo("/inventario/exportar", { formato }); guardarArchivo(a); return a.nombre; }
    );

  const verKardex = async (p) => {
    const r = await accion(
      { cargando: ["Cargando kardex…", "Por favor espera"], exito: { titulo: "Kardex cargado", mensaje: p.titulo }, error: (err) => ({ titulo: "No se pudo cargar el kardex", mensaje: err.message }) },
      () => kardex(p.id)
    );
    if (r.ok) setMov({ producto: p, filas: r.valor });
  };

  const ajustar = (p) => nav.editar(p.id, { ...inicial, productoId: String(p.id) });

  const columnas = [
    { clave: "titulo", etiqueta: "Producto", render: (p) => <span className="celda-producto"><Imagen src={p.imagen} alt={p.titulo} tam="sm" /><span>{p.titulo}<span className="sub">{p.isbn}</span></span></span> },
    { clave: "stock", etiqueta: "Stock actual", num: true },
    { clave: "min", etiqueta: "Stock mínimo", num: true, prioridad: "sec" },
    { clave: "estado", etiqueta: "Estado", render: (p) => { const e = estadoStock(p); return <Estado tono={e.tono}>{e.texto}</Estado>; } },
    { clave: "acciones", etiqueta: "Acciones", render: (p) => (
      <div className="acciones-fila">
        <button type="button" className="btn btn-sm btn-primario" aria-label={`Ajustar existencias de ${p.titulo}`} onClick={() => ajustar(p)}>Ajustar</button>
        <button type="button" className="btn btn-sm btn-secundario" aria-label={`Ver kardex de ${p.titulo}`} onClick={() => verKardex(p)}><History size={14} aria-hidden="true" /> Kardex</button>
      </div>
    ) },
  ];

  const pasos = armarPasos({
    detalleLista: `Existencias · ${activos.length} productos`, nuevo: "Ajuste manual",
    editando: vista.editando, tituloEdicion: "Ajuste manual", detalleEdicion: producto(vista.editando)?.titulo, sucio: f.sucio,
  });

  return (
    <>
      <h2>Control de Inventario</h2>
      <Vistas etiqueta="Vistas de inventario" pasos={pasos} actual={vista.paso} onIr={nav.ir} panelRef={vista.panelRef}>
        {vista.paso === "catalogo" ? (
          <section aria-labelledby="t-lista">
            <div className="panel__cabecera">
              <h3 id="t-lista">Existencias por producto</h3>
              <button type="button" className="btn btn-primario" onClick={nav.nuevo}><SlidersHorizontal size={16} aria-hidden="true" /> Ajuste manual</button>
            </div>
            <Buscador etiqueta="Buscar producto" placeholder="Buscar por nombre o código..." valor={busqueda} onCambio={setBusqueda}>
              <button type="button" className="btn btn-secundario" aria-pressed={soloBajo} onClick={() => setSoloBajo(!soloBajo)}>Stock bajo</button>
            </Buscador>
            <BotonesExportar alExportar={exportar} alPdf={() => setPdf(true)} deshabilitado={!activos.length} />
            {(soloBajo || busqueda) && (
              <div className="etiquetas">
                {soloBajo && <FiltroActivo etiquetaQuitar="Quitar filtro de stock bajo" onQuitar={() => setSoloBajo(false)}>Solo stock bajo</FiltroActivo>}
                {busqueda && <FiltroActivo etiquetaQuitar="Quitar búsqueda" onQuitar={() => setBusqueda("")}>Búsqueda: “{busqueda}”</FiltroActivo>}
              </div>
            )}
            <Conteo mostrados={filtrados.length} total={activos.length} singular="producto" plural="productos" />
            <Tabla
              titulo="Existencias por producto" nombre="productos" clavePagina={`${busqueda}|${soloBajo}`} columnas={columnas} filas={filtrados}
              vacio={
                <Vacio titulo="Ningún producto coincide con los filtros"
                  accion={<button type="button" className="btn btn-secundario" onClick={() => { setBusqueda(""); setSoloBajo(false); }}>Quitar filtros</button>}>
                  {soloBajo && !busqueda ? "Todo el inventario está por encima de su mínimo." : "Prueba con otro nombre."}
                </Vacio>
              }
            />
            {mov && (
              <section aria-labelledby="t-kardex" className="nota--sep">
                <div className="panel__cabecera">
                  <h3 id="t-kardex">Kardex · {mov.producto.titulo}</h3>
                  <button type="button" className="btn btn-sm btn-secundario" onClick={() => setMov(null)}>Cerrar kardex</button>
                </div>
                <Tabla titulo="Movimientos de inventario" nombre="movimientos" clave="id_movimiento" filas={mov.filas}
                  columnas={[
                    { clave: "fecha", etiqueta: "Fecha", nowrap: true, render: (m) => fechaHora(m.fecha) },
                    { clave: "tipo", etiqueta: "Tipo", render: (m) => <Estado tono={m.tipo === "Salida" ? "peligro" : m.tipo === "Entrada" ? "ok" : "info"}>{m.tipo}</Estado> },
                    { clave: "cantidad", etiqueta: "Cantidad", num: true },
                    { clave: "motivo", etiqueta: "Motivo", prioridad: "sec" },
                    { clave: "usuario", etiqueta: "Usuario", prioridad: "ter" },
                  ]}
                  vacio={<Vacio titulo="Sin movimientos">Este producto aún no tiene movimientos registrados.</Vacio>} />
              </section>
            )}
          </section>
        ) : (
          <form className="nuevo" onSubmit={aplicar} noValidate aria-labelledby="t-form">
            <h3 id="t-form">Ajuste manual de existencias</h3>
            <ResumenErrores f={f} />
            <div className="grid-form">
              <Campo f={f} name="productoId" label="Producto" as="select">
                {activos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
              </Campo>
              <Campo f={f} name="tipo" label="Tipo de ajuste" as="select" ayuda={f.valores.tipo === "Corrección" ? "La corrección fija las existencias en la cantidad indicada." : undefined}>
                <option>Entrada</option><option>Salida</option><option>Corrección</option>
              </Campo>
              <Campo f={f} name="cantidad" type="number" min={f.valores.tipo === "Corrección" ? 0 : 1} step="1" inputMode="numeric" placeholder="0"
                label={f.valores.tipo === "Corrección" ? "Existencias correctas" : "Cantidad"}
                ayuda={sel && despues != null && despues >= 0 ? `Existencias actuales: ${sel.stock}. Después del ajuste: ${despues}.` : sel ? `Existencias actuales: ${sel.stock}.` : undefined} />
              <Campo f={f} name="motivo" label="Motivo" as="textarea" className="completo" placeholder="Motivo del ajuste" />
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn btn-primario">Aplicar ajuste</button>
              <button type="button" className="btn btn-secundario" onClick={nav.cancelar}>Cancelar</button>
            </div>
          </form>
        )}
      </Vistas>
      <DialogoSalida vista={vista} nav={nav} texto="Tienes un ajuste sin aplicar. Si sales ahora, se perderá." />
      <VistaPreviaPDF
        abierto={pdf} onCerrar={() => setPdf(false)} titulo="Reporte de inventario"
        subtitulo={`${filtrados.length} productos${soloBajo ? " · solo stock bajo" : ""}${busqueda ? ` · búsqueda “${busqueda}”` : ""}`}
        columnas={[{ etiqueta: "Producto" }, { etiqueta: "Categoría" }, { etiqueta: "Stock", num: true }, { etiqueta: "Mínimo", num: true }, { etiqueta: "Estado" }]}
        filas={filtrados.map((p) => [p.titulo, p.categoria, p.stock, p.min, estadoStock(p).texto])}
      />
    </>
  );
}
