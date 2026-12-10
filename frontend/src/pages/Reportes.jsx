import { useCallback, useEffect, useState } from "react";
import { BotonesExportar, VistaPreviaPDF } from "../components/Exportar";
import { Campo, Estado, GraficaBarras, Paginacion, ResumenErrores, Tabla, Vacio } from "../components/ui";
import { api, guardarArchivo } from "../api/client";
import { useAccion } from "../hooks/useAccion";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { useStore } from "../data/store";
import { diaCorto, dinero, fechaCorta, fechaHora, hoyISO, diaISO, plural } from "../utils/format";

/** Reportes por tipo: Ventas, Inventario, Proveedores, Pedidos (re2: solo Administrador; el backend responde 403 a los demás roles). */
export default function Reportes() {
  usePageTitle("Reportes");
  const { categorias, productos } = useStore();
  const accion = useAccion();

  const inicial = { tipo: "ventas", inicio: diaISO(-29), fin: hoyISO(), categoria: "", producto: "" };
  const [aplicado, setAplicado] = useState(inicial);
  const [datos, setDatos] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState("");
  const [pdf, setPdf] = useState(false);

  // CP-16 / RN-015: fecha inicio <= fecha fin
  const validar = (v) => {
    const e = {};
    if (!v.inicio) e.inicio = "Elige la fecha de inicio";
    if (!v.fin) e.fin = "Elige la fecha final";
    else if (v.inicio && v.fin < v.inicio) e.fin = "La fecha fin no puede ser anterior a la fecha inicio";
    return e;
  };
  const f = useForm(inicial, validar);

  const parametros = (a) => ({ tipo: a.tipo, fecha_inicio: a.inicio, fecha_fin: a.fin, id_categoria: a.categoria, id_producto: a.producto });

  const consultar = useCallback(async (a, pag) => {
    setCargando(true);
    setErrorCarga("");
    try { setDatos(await api.get("/reportes/resumen", { ...parametros(a), page: pag })); }
    catch (err) { setErrorCarga(err.message); }
    finally { setCargando(false); }
  }, []);

  useEffect(() => { consultar(aplicado, pagina); }, [aplicado, pagina, consultar]);

  const generar = f.enviar(async (v) => { setPagina(1); setAplicado({ ...v }); });

  const exportar = (formato) =>
    accion(
      {
        cargando: [`Preparando ${formato.toUpperCase()}…`, "Generando el reporte"],
        exito: (nombre) => ({ titulo: "Reporte descargado", mensaje: nombre }),
        error: (err) => ({ titulo: "No se pudo descargar el reporte", mensaje: err.message }),
      },
      async () => { const a = await api.archivo("/reportes/exportar", { ...parametros(aplicado), formato }); guardarArchivo(a); return a.nombre; }
    );

  const rango = `del ${fechaCorta(aplicado.inicio)} al ${fechaCorta(aplicado.fin)}`;
  const esVentas = !datos || datos.tipo === "ventas";
  const k = datos?.kpis;
  const serie = (() => {
    if (!datos || !esVentas) return [];
    const por = new Map(datos.por_dia.map((d) => [d.dia, Number(d.importe)]));
    const dias = [];
    for (let d = new Date(`${aplicado.inicio}T00:00:00`); d <= new Date(`${aplicado.fin}T00:00:00`) && dias.length < 92; d.setDate(d.getDate() + 1)) {
      const k2 = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      dias.push({ etiqueta: diaCorto(k2), valor: por.get(k2) ?? 0 });
    }
    return dias;
  })();
  const totalGrafica = serie.reduce((s, d) => s + d.valor, 0);
  const mejor = serie.length ? serie.reduce((a, b) => (b.valor > a.valor ? b : a), serie[0]) : null;
  const pg = datos?.pagination;
  const TITULOS = { ventas: "Reporte de ventas", inventario: "Reporte de inventario", proveedores: "Reporte de proveedores", pedidos: "Reporte de pedidos" };
  const sinFecha = datos?.tipo === "inventario" ? " (existencias actuales; el rango de fechas no aplica)" : "";

  const colDetalle = [
    { clave: "fecha", etiqueta: "Fecha", nowrap: true, render: (r) => fechaHora(r.fecha) },
    { clave: "folio", etiqueta: "Folio", nowrap: true },
    { clave: "producto", etiqueta: "Producto" },
    { clave: "categoria", etiqueta: "Categoría", prioridad: "sec" },
    { clave: "cantidad", etiqueta: "Cantidad", num: true, prioridad: "sec" },
    { clave: "precio_unitario", etiqueta: "Precio unit.", num: true, prioridad: "ter", render: (r) => dinero(r.precio_unitario) },
    { clave: "importe", etiqueta: "Importe", num: true, render: (r) => dinero(r.importe) },
  ];

  return (
    <>
      <h2>Reportes</h2>

      <form className="nuevo" onSubmit={generar} noValidate aria-labelledby="t-form">
        <h3 id="t-form" className="sr-only">Parámetros del reporte</h3>
        <ResumenErrores f={f} />
        <div className="grid-form grid-form--3">
          <Campo f={f} name="tipo" label="Tipo de reporte" as="select">
            <option value="ventas">Ventas</option>
            <option value="inventario">Inventario</option>
            <option value="proveedores">Proveedores</option>
            <option value="pedidos">Pedidos</option>
          </Campo>
          <Campo f={f} name="inicio" label="Fecha inicio" type="date" max={hoyISO()} />
          <Campo f={f} name="fin" label="Fecha fin" type="date" min={f.valores.inicio || undefined} max={hoyISO()} />
          {f.valores.tipo === "ventas" && <>
          <Campo f={f} name="categoria" label="Categoría" opcional as="select">
            <option value="">Todas</option>
            {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
          </Campo>
          <Campo f={f} name="producto" label="Producto" opcional as="select">
            <option value="">Todos</option>
            {productos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </Campo></>}
        </div>
        <div className="acciones-form">
          <button type="submit" className="btn btn-primario" disabled={cargando} aria-busy={cargando || undefined}>{cargando ? "Generando…" : "Generar"}</button>
        </div>
      </form>

      <BotonesExportar alExportar={exportar} alPdf={() => setPdf(true)} deshabilitado={!datos} />

      {errorCarga && <Vacio titulo="No se pudo generar el reporte">{errorCarga}</Vacio>}
      {datos && !esVentas && (
        <section aria-labelledby="t-generico">
          <h3 id="t-generico">{datos.titulo}</h3>
          <p className="conteo" role="status" aria-live="polite">{plural(datos.total, "registro", "registros")} {datos.tipo === "inventario" ? "" : rango}{sinFecha}.</p>
          <Tabla titulo={datos.titulo} nombre="filas" clave="__i"
            filas={datos.rows.map((r, i) => Object.fromEntries([["__i", i], ...datos.headers.map((h, j) => [h, r[j]])]))}
            columnas={datos.headers.map((h) => ({ clave: h, etiqueta: h, render: (r) => (r[h] == null || r[h] === "" ? "—" : typeof r[h] === "number" && /total|costo|precio/i.test(h) ? dinero(r[h]) : String(r[h])) }))}
            vacio={<Vacio titulo="No hay datos para este reporte">Prueba con otro rango de fechas.</Vacio>} />
        </section>
      )}
      {datos && esVentas && (
        <>
          <p className="conteo seccion" role="status" aria-live="polite">
            Reporte de ventas {rango}: {plural(k.tickets, "ticket", "tickets")}, {plural(Number(k.unidades), "unidad", "unidades")} e importe {dinero(k.importe)}.
          </p>

          <section className="stats" aria-label="Indicadores del reporte">
            <div className="stat"><span>Tickets</span><strong>{k.tickets}</strong></div>
            <div className="stat"><span>Unidades vendidas</span><strong>{Number(k.unidades).toLocaleString("es-MX")}</strong></div>
            <div className="stat"><span>Importe vendido</span><strong>{dinero(k.importe)}</strong></div>
          </section>

          <section aria-labelledby="t-grafica">
            <h3 id="t-grafica">Ventas por día</h3>
            {totalGrafica === 0 ? <Vacio titulo="No hay ventas en este periodo">Prueba con otro rango de fechas o quita filtros.</Vacio> : (
              <GraficaBarras datos={serie} unidad="Ventas" formatoValor={dinero}
                resumen={`Ventas por día ${rango}: ${dinero(totalGrafica)} en total. El mejor día fue el ${mejor.etiqueta}, con ${dinero(mejor.valor)}.`} />
            )}
          </section>

          <section aria-labelledby="t-top">
            <h3 id="t-top">Productos más vendidos</h3>
            <Tabla titulo="Productos más vendidos" nombre="productos" clave="id_producto" filas={datos.top_productos}
              columnas={[
                { clave: "producto", etiqueta: "Producto" },
                { clave: "categoria", etiqueta: "Categoría", prioridad: "sec" },
                { clave: "unidades", etiqueta: "Unidades", num: true },
                { clave: "importe", etiqueta: "Importe", num: true, render: (r) => dinero(r.importe) },
              ]}
              vacio={<Vacio titulo="Sin ventas en el periodo">Aquí verás el top 10 de productos.</Vacio>} />
          </section>

          <section aria-labelledby="t-cat">
            <h3 id="t-cat">Ventas por categoría y forma de pago</h3>
            <div className="dos-columnas">
              <Tabla titulo="Ventas por categoría" nombre="categorías" clave="id_categoria" filas={datos.por_categoria}
                columnas={[
                  { clave: "categoria", etiqueta: "Categoría" },
                  { clave: "unidades_vendidas", etiqueta: "Unidades", num: true },
                  { clave: "ingresos", etiqueta: "Importe", num: true, render: (r) => dinero(r.ingresos) },
                ]} vacio={<Vacio titulo="Sin datos" />} />
              <Tabla titulo="Ventas por forma de pago" nombre="formas de pago" clave="forma_pago" filas={datos.por_forma_pago}
                columnas={[
                  { clave: "forma_pago", etiqueta: "Forma de pago", render: (r) => <Estado tono={r.forma_pago === "Mixto" ? "info" : "neutro"}>{r.forma_pago}</Estado> },
                  { clave: "cantidad_ventas", etiqueta: "Tickets", num: true },
                  { clave: "monto_total", etiqueta: "Monto", num: true, render: (r) => dinero(r.monto_total) },
                ]} vacio={<Vacio titulo="Sin datos" />} />
            </div>
          </section>

          <section aria-labelledby="t-detalle">
            <h3 id="t-detalle">Detalle del reporte de ventas</h3>
            <Tabla titulo="Detalle del reporte de ventas" nombre="filas" clave="__i" porPagina={1000}
              filas={datos.items.map((r, i) => ({ ...r, __i: `${pg.page}-${i}` }))} columnas={colDetalle}
              vacio={<Vacio titulo="No hay datos para este reporte">Prueba con otro rango de fechas.</Vacio>} />
            <Paginacion pagina={pg.page} paginas={pg.total_pages} total={pg.total} desde={(pg.page - 1) * pg.page_size + 1}
              hasta={Math.min(pg.page * pg.page_size, pg.total)} nombre="filas" onIr={setPagina} />
          </section>
        </>
      )}

      <VistaPreviaPDF
        abierto={pdf} onCerrar={() => setPdf(false)} titulo={TITULOS[aplicado.tipo]}
        subtitulo={`Periodo ${rango}${aplicado.categoria ? " · categoría filtrada" : ""}${aplicado.producto ? " · producto filtrado" : ""}`}
        resumen={datos ? (esVentas ? `${k.tickets} tickets · ${Number(k.unidades)} unidades · ${dinero(k.importe)}` : `${datos.total} registros`) : ""}
        columnas={esVentas
          ? [{ etiqueta: "Fecha" }, { etiqueta: "Folio" }, { etiqueta: "Producto" }, { etiqueta: "Categoría" }, { etiqueta: "Cant.", num: true }, { etiqueta: "Importe", num: true }]
          : (datos?.headers ?? []).map((h) => ({ etiqueta: h }))}
        filas={esVentas
          ? (datos?.items ?? []).map((r) => [fechaHora(r.fecha), r.folio, r.producto, r.categoria, r.cantidad, dinero(r.importe)])
          : (datos?.rows ?? []).map((r) => r.map((c) => (c == null || c === "" ? "—" : String(c))))}
      />
    </>
  );
}
