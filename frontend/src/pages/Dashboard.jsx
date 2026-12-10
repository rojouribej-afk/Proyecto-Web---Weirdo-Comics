import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Estado, GraficaBarras, Tabla, Vacio } from "../components/ui";
import { useStore } from "../data/store";
import { useAuth } from "../hooks/auth";
import { usePageTitle } from "../hooks/usePageTitle";
import { diaCorto, diaISO, dinero, fechaHora } from "../utils/format";

export default function Dashboard() {
  usePageTitle("Inicio");
  const { dashboard } = useStore();
  const { usuario } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);
  const [corte, setCorte] = useState("");

  useEffect(() => {
    dashboard().then((r) => { setD(r); setCorte(`al ${fechaHora(new Date().toISOString())}`); }).catch((e) => setError(e.message));
  }, [dashboard]);

  if (error) return <><h2>Dashboard</h2><Vacio titulo="No se pudo cargar el tablero">{error}</Vacio></>;
  if (!d) return <><h2>Dashboard</h2><p className="nota" role="status">Cargando indicadores…</p></>;

  const { indicadores: i } = d;
  const porDia = new Map(d.ventas_30_dias.map((x) => [x.dia, Number(x.total)]));
  const serie = Array.from({ length: 30 }, (_, n) => {
    const k = diaISO(-(29 - n));
    return { clave: k, etiqueta: diaCorto(k), valor: porDia.get(k) ?? 0 };
  });
  const total30 = serie.reduce((s, x) => s + x.valor, 0);
  const mejor = serie.reduce((a, b) => (b.valor > a.valor ? b : a), serie[0]);
  const verVentas = usuario.rol === "Administrador" || usuario.rol === "Cajero";
  const verPedidos = usuario.rol !== "Cajero";

  const columnas = [
    { clave: "folio", etiqueta: "Folio", nowrap: true },
    { clave: "fecha", etiqueta: "Fecha", prioridad: "ter", render: (v) => fechaHora(v.fecha) },
    { clave: "total", etiqueta: "Monto", num: true, render: (v) => dinero(v.total) },
    { clave: "cajero", etiqueta: "Usuario", prioridad: "sec" },
    { clave: "forma_pago", etiqueta: "Pago", prioridad: "sec" },
    { clave: "estado", etiqueta: "Estado", render: () => <Estado tono="ok">Completada</Estado> },
  ];

  return (
    <>
      <h2>Dashboard</h2>

      <section className="stats" aria-label="Indicadores principales">
        <Link className="stat" to={usuario.rol === "Cajero" ? "/ventas" : "/productos"}><span>Productos</span><strong>{i.productos_activos}</strong><small>{corte}</small></Link>
        <Link className="stat" to={usuario.rol === "Cajero" ? "/ventas" : "/inventario"}><span>Stock Total</span><strong>{Number(i.stock_total).toLocaleString("es-MX")}</strong><small>{corte} · {i.stock_bajo} en nivel crítico</small></Link>
        <Link className="stat" to={usuario.rol === "Administrador" ? "/reportes" : "/ventas"}><span>Ventas Hoy</span><strong>{dinero(i.ventas_hoy)}</strong><small>{corte}</small></Link>
        <Link className="stat" to={verPedidos ? "/pedidos" : "/inicio"}><span>Pedidos Pendientes</span><strong>{i.pedidos_en_curso}</strong><small>{corte}</small></Link>
      </section>

      <section aria-labelledby="t-grafica">
        <h3 id="t-grafica">Ventas últimos 30 días</h3>
        {total30 === 0 ? (
          <Vacio titulo="Aún no hay ventas en este periodo" accion={verVentas && <Link className="btn btn-primario" to="/ventas">Registrar una venta</Link>}>
            Cuando registres ventas, aquí verás cómo evolucionan día a día.
          </Vacio>
        ) : (
          <GraficaBarras
            datos={serie} unidad="Ventas" formatoValor={dinero}
            resumen={`Ventas de los últimos 30 días: ${dinero(total30)} en total. El mejor día fue el ${mejor.etiqueta}, con ${dinero(mejor.valor)}.`}
          />
        )}
      </section>

      <section aria-labelledby="t-ultimas">
        <h3 id="t-ultimas">Últimas Ventas</h3>
        <Tabla
          titulo="Últimas ventas registradas" columnas={columnas} filas={d.ultimas_ventas} clave="folio"
          vacio={<Vacio titulo="Aún no hay ventas">Las ventas que registres aparecerán aquí.</Vacio>}
        />
        {verVentas && <p className="nota nota--sep"><Link className="enlace" to="/ventas">Ver todos los tickets</Link>{usuario.rol === "Administrador" && <> · <Link className="enlace" to="/reportes">Ver reporte completo</Link></>}</p>}
      </section>
    </>
  );
}
