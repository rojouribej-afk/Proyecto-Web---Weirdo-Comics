import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { DialogoSalida, Vistas, armarPasos } from "../components/Pasos";
import { Buscador, Campo, Filtro, Conteo, Estado, FiltroActivo, ResumenErrores, Tabla, Vacio } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { useAccion } from "../hooks/useAccion";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { useVistaEdicion } from "../hooks/useVistaEdicion";
import { useStore } from "../data/store";
import { esCorreo, idFmt } from "../utils/format";

const INICIAL = { nombre: "", correo: "", rolId: "", password: "", password2: "" };

export default function Usuarios() {
  usePageTitle("Usuarios");
  const { usuarios, roles, crearUsuario, editarUsuario, setUsuarioActivo } = useStore();
  const { showToast } = useToast();
  const accion = useAccion();
  const vista = useVistaEdicion();
  const { editando } = vista;
  const [busqueda, setBusqueda] = useState("");

  const validar = (v) => {
    const e = {};
    if (!v.nombre.trim()) e.nombre = "Escribe el nombre completo";
    if (!v.correo.trim()) e.correo = "Escribe el correo electrónico";
    else if (!esCorreo(v.correo)) e.correo = "Escribe un correo con formato usuario@weirdo.com";
    if (!v.rolId) e.rolId = "Selecciona un rol";
    if (!editando) {
      if (v.password.length < 8 || !/\d/.test(v.password) || !/[A-Za-z]/.test(v.password)) e.password = "La contraseña temporal debe tener 8 o más caracteres, con letras y números"; // RN-002
      if (!v.password2) e.password2 = "Repite la contraseña para confirmarla";
      else if (v.password2 !== v.password) e.password2 = "Las contraseñas no coinciden";
    }
    return e;
  };
  const f = useForm(INICIAL, validar);
  const nav = vista.con(f, "nombre");

  const guardar = f.enviar(async (v) => {
    const r = await accion(
      {
        cargando: ["Guardando usuario…", "Por favor espera"],
        exito: (u) => ({ titulo: editando ? "Cambios guardados" : "Usuario creado", mensaje: u.nombre }),
        error: (err) => ({ titulo: "No se pudo guardar el usuario", mensaje: err.campo ? `${err.message} Corrígelo en el campo marcado.` : err.message }),
      },
      () => (editando ? editarUsuario(editando, v) : crearUsuario(v))
    );
    if (r.ok) nav.terminar();
    else if (r.error.campo) f.errorDeServidor(r.error.campo, r.error.message);
  });

  const empezarEdicion = (u) => nav.editar(u.id, { ...INICIAL, nombre: u.nombre, correo: u.correo, rolId: String(u.rolId) });

  // RN-003: baja lógica por sp_desactivar_usuario (no se borra el historial); no permite el último administrador
  const alternar = async (u) => {
    const activar = !u.activo;
    const r = await accion(
      {
        cargando: [activar ? "Activando usuario…" : "Desactivando usuario…", "Por favor espera"],
        exito: { titulo: activar ? "Usuario activado" : "Usuario desactivado", mensaje: u.nombre },
        error: (err) => ({ titulo: `No se puede ${activar ? "activar" : "desactivar"} a ${u.nombre}`, mensaje: `${err.message}${activar ? "" : " Crea o activa otro administrador primero."}` }),
      },
      () => setUsuarioActivo(u.id, activar)
    );
    if (r.ok) {
      showToast("success", activar ? "Usuario activado" : "Usuario desactivado", u.nombre, {
        action: {
          label: "Deshacer",
          onClick: async () => {
            try { await setUsuarioActivo(u.id, !activar); showToast("info", "Cambio deshecho", `${u.nombre} volvió a estar ${activar ? "inactivo" : "activo"}.`); }
            catch (err) { showToast("error", "No se pudo deshacer", err.message); }
          },
        },
      });
    }
  };

  const [fRol, setFRol] = useState("");
  const [fEstado, setFEstado] = useState("");
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return usuarios.filter((u) =>
      (!q || [u.nombre, u.correo, u.rol].some((t) => t.toLowerCase().includes(q))) &&
      (!fRol || u.rol === fRol) &&
      (!fEstado || (fEstado === "activo" ? u.activo : fEstado === "inactivo" ? !u.activo : u.requiereCambio)));
  }, [usuarios, busqueda, fRol, fEstado]);

  const columnas = [
    { clave: "id", etiqueta: "ID", prioridad: "ter", nowrap: true, render: (u) => idFmt("U", u.id) },
    { clave: "nombre", etiqueta: "Nombre" },
    { clave: "correo", etiqueta: "Correo", prioridad: "sec" },
    { clave: "rol", etiqueta: "Rol", prioridad: "sec" },
    { clave: "estado", etiqueta: "Estado", render: (u) => <><Estado tono={u.activo ? "ok" : "neutro"}>{u.activo ? "Activo" : "Inactivo"}</Estado>{u.requiereCambio && <span className="sub">Debe cambiar su clave</span>}</> },
    { clave: "acciones", etiqueta: "Acciones", render: (u) => (
      <div className="acciones-fila">
        <button type="button" className="btn btn-sm btn-primario" aria-label={`Editar ${u.nombre}`} onClick={() => empezarEdicion(u)}>Editar</button>
        <button type="button" className={`btn btn-sm ${u.activo ? "btn-peligro" : "btn-secundario"}`} aria-label={`${u.activo ? "Desactivar" : "Activar"} a ${u.nombre}`} onClick={() => alternar(u)}>
          {u.activo ? "Desactivar" : "Activar"}
        </button>
      </div>
    ) },
  ];

  const pasos = armarPasos({
    detalleLista: `Usuarios · ${usuarios.length}`, nuevo: "Nuevo Usuario",
    editando, detalleEdicion: usuarios.find((u) => u.id === editando)?.nombre, sucio: f.sucio,
  });

  return (
    <>
      <h2>Administración de Usuarios</h2>
      <Vistas etiqueta="Vistas de usuarios" pasos={pasos} actual={vista.paso} onIr={nav.ir} panelRef={vista.panelRef}>
        {vista.paso === "catalogo" ? (
          <section aria-labelledby="t-lista">
            <div className="panel__cabecera">
              <h3 id="t-lista">Usuarios del sistema</h3>
              <button type="button" className="btn btn-primario" onClick={nav.nuevo}><Plus size={16} aria-hidden="true" /> Nuevo Usuario</button>
            </div>
            <Buscador etiqueta="Buscar usuario" placeholder="Buscar usuario..." valor={busqueda} onCambio={setBusqueda} boton="Filtrar" tonoBoton="secundario" />
            <div className="filtros">
              <Filtro id="f-rol" etiqueta="Rol" valor={fRol} onCambio={setFRol} opciones={[["", "Todos"], ...[...new Set(usuarios.map((u) => u.rol))].map((r) => [r, r])]} />
              <Filtro id="f-estado" etiqueta="Estado" valor={fEstado} onCambio={setFEstado} opciones={[["", "Todos"], ["activo", "Activos"], ["inactivo", "Inactivos"], ["cambio", "Deben cambiar su clave"]]} />
              {(fRol || fEstado) && <button type="button" className="btn btn-secundario" onClick={() => { setFRol(""); setFEstado(""); }}>Limpiar filtros</button>}
            </div>
            {busqueda && <div className="etiquetas"><FiltroActivo etiquetaQuitar="Quitar búsqueda" onQuitar={() => setBusqueda("")}>Búsqueda: “{busqueda}”</FiltroActivo></div>}
            <Conteo mostrados={filtrados.length} total={usuarios.length} singular="usuario" plural="usuarios" />
            <Tabla
              titulo="Usuarios del sistema" nombre="usuarios" clavePagina={`${busqueda}|${fRol}|${fEstado}`} columnas={columnas} filas={filtrados}
              vacio={usuarios.length === 0
                ? <Vacio titulo="Aún no hay usuarios" accion={<button type="button" className="btn btn-primario" onClick={nav.nuevo}>Nuevo Usuario</button>}>Crea el primero para verlo aquí.</Vacio>
                : <Vacio titulo={`Sin resultados para “${busqueda}”`} accion={<button type="button" className="btn btn-secundario" onClick={() => setBusqueda("")}>Borrar búsqueda</button>}>Prueba con el nombre, el correo o el rol.</Vacio>}
            />
          </section>
        ) : (
          <form className="nuevo" onSubmit={guardar} noValidate aria-labelledby="t-form">
            <h3 id="t-form">{editando ? "Editar Usuario" : "Nuevo Usuario"}</h3>
            <ResumenErrores f={f} />
            <div className="grid-form">
              <Campo f={f} name="nombre" label="Nombre completo" placeholder="Nombre completo" autoComplete="off" />
              <Campo f={f} name="correo" label="Correo electrónico" type="email" placeholder="usuario@weirdo.com" autoComplete="off" inputMode="email" readOnly={!!editando} ayuda={editando ? "El correo no se puede cambiar." : undefined} />
              <Campo f={f} name="rolId" label="Rol" as="select">
                <option value="">Selecciona…</option>
                {roles.map((r) => <option key={r.id_rol} value={r.id_rol}>{r.nombre}</option>)}
              </Campo>
              {!editando && (
                <>
                  <Campo f={f} name="password" label="Contraseña temporal" type="password" placeholder="Ej. Temporal2026" autoComplete="new-password" ayuda="Mínimo 8 caracteres con letras y números. Se le pedirá cambiarla en su primer acceso." />
                  <Campo f={f} name="password2" label="Confirmar contraseña" type="password" placeholder="Repetir contraseña" autoComplete="new-password" />
                </>
              )}
              {editando && <p className="nota completo">La contraseña no se cambia desde aquí.</p>}
            </div>
            <div className="acciones-form">
              <button type="submit" className="btn btn-primario">{editando ? "Guardar Cambios" : "Crear Usuario"}</button>
              <button type="button" className="btn btn-secundario" onClick={nav.cancelar}>Cancelar</button>
            </div>
          </form>
        )}
      </Vistas>
      <DialogoSalida vista={vista} nav={nav} texto="Tienes datos del usuario sin guardar. Si sales ahora, se perderán." />
    </>
  );
}
