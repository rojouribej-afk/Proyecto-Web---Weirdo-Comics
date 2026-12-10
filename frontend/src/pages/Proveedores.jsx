import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { DialogoSalida, Vistas, armarPasos } from "../components/Pasos";
import { Buscador, Campo, Filtro, Conteo, Estado, FiltroActivo, ResumenErrores, Tabla, Vacio } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { useAccion } from "../hooks/useAccion";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { useVistaEdicion } from "../hooks/useVistaEdicion";
import { useStore } from "../data/store";
import { esCorreo } from "../utils/format";

const INICIAL = { empresa: "", rfc: "", telefono: "", email: "", direccion: "" };

function validar(v) {
  const e = {};
  if (!v.empresa.trim()) e.empresa = "Escribe el nombre de la empresa";
  if (!v.rfc.trim()) e.rfc = "Escribe el RFC/CNT del proveedor";
  else if (!/^[A-Za-z0-9]{6,13}$/.test(v.rfc.trim())) e.rfc = "El RFC/CNT debe tener de 6 a 13 caracteres alfanuméricos, sin espacios";
  if (!v.telefono.trim()) e.telefono = "Escribe un teléfono de contacto";
  else if (v.telefono.replace(/\D/g, "").length < 10) e.telefono = "El teléfono debe tener al menos 10 dígitos";
  if (!v.email.trim()) e.email = "Escribe el correo electrónico del proveedor";
  else if (!esCorreo(v.email)) e.email = "Escribe un correo con formato nombre@empresa.com";
  if (v.direccion.length > 200) e.direccion = `La dirección admite 200 caracteres como máximo (llevas ${v.direccion.length})`;
  return e;
}

export default function Proveedores() {
  usePageTitle("Proveedores");
  const { proveedores, pedidos, crearProveedor, editarProveedor, setProveedorActivo } = useStore();
  const { showToast } = useToast();
  const accion = useAccion();
  const navegar = useNavigate();
  const vista = useVistaEdicion();
  const { editando } = vista;
  const [busqueda, setBusqueda] = useState("");
  const f = useForm(INICIAL, validar);
  const nav = vista.con(f, "empresa");

  const guardar = f.enviar(async (v) => {
    const r = await accion(
      {
        cargando: ["Guardando proveedor…", "Por favor espera"],
        exito: (p) => ({ titulo: editando ? "Cambios guardados" : "Proveedor guardado", mensaje: p.empresa }),
        error: (err) => ({ titulo: "No se pudo guardar el proveedor", mensaje: err.campo ? `${err.message} Corrígelo en el campo marcado.` : err.message }),
      },
      () => (editando ? editarProveedor(editando, v) : crearProveedor(v))
    );
    if (r.ok) nav.terminar();
    else if (r.error.campo) f.errorDeServidor(r.error.campo, r.error.message);
  });

  const empezarEdicion = (p) =>
    nav.editar(p.id, { empresa: p.empresa, rfc: p.rfc, telefono: p.telefono, email: p.email, direccion: p.direccion });

  // RN-012: baja lógica por sp_desactivar_proveedor; no se puede inactivar con pedidos Creado/Enviado
  const alternar = async (p) => {
    const activar = !p.activo;
    const r = await accion(
      {
        cargando: [activar ? "Activando proveedor…" : "Inactivando proveedor…", "Por favor espera"],
        exito: { titulo: activar ? "Proveedor activado" : "Proveedor inactivado", mensaje: p.empresa },
        error: (err) => ({
          titulo: `No se puede ${activar ? "activar" : "inactivar"} a ${p.empresa}`,
          mensaje: err.extra?.estado === 422 ? "Tiene pedidos en curso (Creado o Enviado). Recíbelos y vuelve a intentarlo." : err.message,
          opciones: err.extra?.estado === 422 ? { action: { label: "Ver pedidos", onClick: () => navegar("/pedidos") } } : undefined,
        }),
      },
      () => setProveedorActivo(p.id, activar)
    );
    if (r.ok) {
      showToast("success", activar ? "Proveedor activado" : "Proveedor inactivado", p.empresa, {
        action: {
          label: "Deshacer",
          onClick: async () => {
            try { await setProveedorActivo(p.id, !activar); showToast("info", "Cambio deshecho", `${p.empresa} volvió a estar ${activar ? "inactivo" : "activo"}.`); }
            catch (err) { showToast("error", "No se pudo deshacer", err.message); }
          },
        },
      });
    }
  };

  const [fEstado, setFEstado] = useState("");
  const [fPed, setFPed] = useState("");
  const enCurso = useMemo(() => new Set(pedidos.filter((x) => x.estado !== "Recibido").map((x) => x.proveedorId)), [pedidos]);
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return proveedores.filter((p) =>
      (!q || [p.empresa, p.direccion, p.email, p.rfc].some((t) => t.toLowerCase().includes(q))) &&
      (!fEstado || (fEstado === "activo") === p.activo) &&
      (!fPed || (fPed === "con") === enCurso.has(p.id)));
  }, [proveedores, busqueda, fEstado, fPed, enCurso]);

  const columnas = [
    { clave: "empresa", etiqueta: "Empresa" },
    { clave: "rfc", etiqueta: "RFC/CNT", prioridad: "sec", nowrap: true },
    { clave: "telefono", etiqueta: "Teléfono", prioridad: "sec", nowrap: true },
    { clave: "email", etiqueta: "Correo", prioridad: "sec" },
    { clave: "direccion", etiqueta: "Dirección", prioridad: "ter" },
    { clave: "estado", etiqueta: "Estado", render: (p) => <Estado tono={p.activo ? "ok" : "neutro"}>{p.activo ? "Activo" : "Inactivo"}</Estado> },
    { clave: "acciones", etiqueta: "Acciones", render: (p) => (
      <div className="acciones-fila">
        <button type="button" className="btn btn-sm btn-primario" aria-label={`Editar ${p.empresa}`} onClick={() => empezarEdicion(p)}>Editar</button>
        <button type="button" className={`btn btn-sm ${p.activo ? "btn-peligro" : "btn-secundario"}`} aria-label={`${p.activo ? "Inactivar" : "Activar"} ${p.empresa}`} onClick={() => alternar(p)}>
          {p.activo ? "Inactivar" : "Activar"}
        </button>
      </div>
    ) },
  ];

  const pasos = armarPasos({
    detalleLista: `Directorio · ${proveedores.length} proveedores`, nuevo: "Nuevo Proveedor",
    editando, detalleEdicion: proveedores.find((p) => p.id === editando)?.empresa, sucio: f.sucio,
  });

  return (
    <>
      <h2>Gestión de Proveedores</h2>
      <Vistas etiqueta="Vistas de proveedores" pasos={pasos} actual={vista.paso} onIr={nav.ir} panelRef={vista.panelRef}>
        {vista.paso === "catalogo" ? (
          <section aria-labelledby="t-lista">
            <div className="panel__cabecera">
              <h3 id="t-lista">Directorio de proveedores</h3>
              <button type="button" className="btn btn-primario" onClick={nav.nuevo}><Plus size={16} aria-hidden="true" /> Nuevo Proveedor</button>
            </div>
            <Buscador etiqueta="Buscar proveedor" placeholder="Buscar proveedor..." valor={busqueda} onCambio={setBusqueda} />
            <div className="filtros">
              <Filtro id="f-estado" etiqueta="Estado" valor={fEstado} onCambio={setFEstado} opciones={[["", "Todos"], ["activo", "Activos"], ["inactivo", "Inactivos"]]} />
              <Filtro id="f-ped" etiqueta="Pedidos en curso" valor={fPed} onCambio={setFPed} opciones={[["", "Todos"], ["con", "Con pedidos Creado/Enviado"], ["sin", "Sin pedidos en curso"]]} />
              {(fEstado || fPed) && <button type="button" className="btn btn-secundario" onClick={() => { setFEstado(""); setFPed(""); }}>Limpiar filtros</button>}
            </div>
            {busqueda && <div className="etiquetas"><FiltroActivo etiquetaQuitar="Quitar búsqueda" onQuitar={() => setBusqueda("")}>Búsqueda: “{busqueda}”</FiltroActivo></div>}
            <Conteo mostrados={filtrados.length} total={proveedores.length} singular="proveedor" plural="proveedores" />
            <Tabla
              titulo="Directorio de proveedores" nombre="proveedores" clavePagina={`${busqueda}|${fEstado}|${fPed}`} columnas={columnas} filas={filtrados}
              vacio={proveedores.length === 0
                ? <Vacio titulo="Aún no hay proveedores" accion={<button type="button" className="btn btn-primario" onClick={nav.nuevo}>Nuevo Proveedor</button>}>Registra el primero para verlo aquí.</Vacio>
                : <Vacio titulo={`Sin resultados para “${busqueda}”`} accion={<button type="button" className="btn btn-secundario" onClick={() => setBusqueda("")}>Borrar búsqueda</button>}>Prueba con el nombre, la dirección o el correo.</Vacio>}
            />
          </section>
        ) : (
          <form className="nuevo" onSubmit={guardar} noValidate aria-labelledby="t-form">
            <h3 id="t-form">{editando ? "Editar Proveedor" : "Nuevo Proveedor"}</h3>
            <ResumenErrores f={f} />
            <div className="grid-form">
              <Campo f={f} name="empresa" label="Nombre de empresa" placeholder="Nombre del proveedor" autoComplete="organization" />
              <Campo f={f} name="rfc" label="RFC / CNT" placeholder="Ej. PCM8501012A1" maxLength={13} ayuda="6 a 13 caracteres alfanuméricos, sin espacios. Debe ser único." />
              <Campo f={f} name="telefono" label="Teléfono" type="tel" placeholder="(555) 123-4567" autoComplete="tel" />
              <Campo f={f} name="email" label="Correo electrónico" type="email" placeholder="correo@proveedor.com" autoComplete="email" inputMode="email" />
              <Campo f={f} name="direccion" label="Dirección" opcional className="completo" placeholder="Dirección completa" autoComplete="street-address" ayuda="Máximo 200 caracteres." />
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn btn-primario">{editando ? "Guardar Cambios" : "Guardar Proveedor"}</button>
              <button type="button" className="btn btn-secundario" onClick={nav.cancelar}>Cancelar</button>
            </div>
          </form>
        )}
      </Vistas>
      <DialogoSalida vista={vista} nav={nav} texto="Tienes datos del proveedor sin guardar. Si sales ahora, se perderán." />
    </>
  );
}
