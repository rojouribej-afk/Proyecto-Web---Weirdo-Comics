import { Campo, ResumenErrores } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { useAuth } from "../hooks/auth";
import { useForm } from "../hooks/useForm";
import { useStore } from "../data/store";
import { useAccion } from "../hooks/useAccion";
import { usePageTitle } from "../hooks/usePageTitle";
import { esperar } from "../utils/format";

/**
 * Vista previa de todas las variaciones del Toast. Sirve para revisar el aspecto y el
 * comportamiento de cada una (y como ejemplo de uso de la API).
 */
const validarClave = (v) => {
  const e = {};
  if (!v.actual) e.actual = "Escribe tu contraseña actual";
  if (v.nueva.length < 8 || !/\d/.test(v.nueva) || !/[A-Za-z]/.test(v.nueva)) e.nueva = "La nueva contraseña debe tener 8 o más caracteres, con letras y números";
  else if (v.nueva === v.actual) e.nueva = "La nueva contraseña debe ser distinta de la actual";
  if (!v.repetir) e.repetir = "Repite la nueva contraseña";
  else if (v.repetir !== v.nueva) e.repetir = "Las contraseñas no coinciden";
  return e;
};

export default function Configuracion() {
  usePageTitle("Configuración");
  const { usuario, claveCambiada } = useAuth();
  const { cambiarClave } = useStore();
  const fc = useForm({ actual: "", nueva: "", repetir: "" }, validarClave);
  const guardarClave = fc.enviar(async (v) => {
    const r = await accion(
      {
        cargando: ["Actualizando contraseña…", "Por favor espera"],
        exito: { titulo: "Contraseña actualizada", mensaje: "Úsala la próxima vez que inicies sesión." },
        error: (err) => ({ titulo: "No se pudo cambiar la contraseña", mensaje: err.message }),
      },
      () => cambiarClave(v.actual, v.nueva)
    );
    if (r.ok) { fc.reset(); claveCambiada(); }
    else if (r.error.campo === "password_actual" || r.error.campo === "password_nueva") fc.errorDeServidor(r.error.campo === "password_actual" ? "actual" : "nueva", r.error.message);
  });
  const { showToast, hideToast } = useToast();
  const accion = useAccion();

  const pruebas = [
    { t: "Éxito", d: "Se cierra solo a los 6 s; se pausa al pasar el cursor o enfocarlo.",
      f: () => showToast("success", "Producto guardado", "Batman: Año Uno (#P-0001)") },
    { t: "Éxito con deshacer", d: "Con acción, se queda 10 s para dar tiempo de deshacer.",
      f: () => showToast("success", "Producto desactivado", "Maus", { action: { label: "Deshacer", onClick: () => showToast("info", "Cambio deshecho", "Maus volvió a estar activo.") } }) },
    { t: "Información", d: "Avisos neutrales; se cierra solo a los 8 s.",
      f: () => showToast("info", "Cambios descartados", "El formulario volvió a su estado inicial.") },
    { t: "Información con acción", d: "Ofrece el siguiente paso sin interrumpir.",
      f: () => showToast("info", "Stock bajo", "2 productos están por debajo de su mínimo.", { action: { label: "Ver inventario", onClick: () => showToast("success", "Listo", "Abre Inventario desde el menú.") } }) },
    { t: "Error", d: "Permanece hasta cerrarlo; se anuncia de inmediato a lectores de pantalla.",
      f: () => showToast("error", "No se pudo guardar el producto", "Ya existe un producto con ese ISBN o código.") },
    { t: "Error con reintento", d: "Indica qué pasó y cómo seguir.",
      f: () => showToast("error", "No se pudo exportar", "La conexión se interrumpió.", { action: { label: "Reintentar", onClick: () => showToast("success", "Inventario exportado", "inventario.csv · 12 productos") } }) },
    { t: "Cargando → éxito", d: "El flujo completo de una operación que sale bien.",
      f: () => accion({ cargando: ["Guardando…", "Por favor espera"], exito: { titulo: "Guardado", mensaje: "La operación terminó correctamente." } }, () => esperar(300)) },
    { t: "Cargando → error", d: "El flujo de una operación que falla.",
      f: () => accion({ cargando: ["Guardando…", "Por favor espera"], error: { titulo: "No se pudo guardar", mensaje: "Revisa tu conexión e inténtalo de nuevo." } }, async () => { await esperar(300); throw new Error("Falló"); }) },
    { t: "Ocultar manualmente", d: "Cierra el aviso actual con hideToast().",
      f: () => { showToast("loading", "Procesando…", "Esto no se cierra solo"); setTimeout(hideToast, 2500); } },
  ];

  return (
    <>
      <h2>Configuración</h2>
      <section aria-labelledby="t-cuenta">
        <h3 id="t-cuenta">Mi cuenta</h3>
        <p className="nota">{usuario.nombre} · {usuario.correo} · {usuario.rol}</p>
        {usuario.requiereCambio && <p className="nota" role="alert"><strong>Tu contraseña es temporal.</strong> Cámbiala ahora para continuar de forma segura.</p>}
        <form className="nuevo" onSubmit={guardarClave} noValidate aria-labelledby="t-clave">
          <h4 id="t-clave">Cambiar contraseña</h4>
          <ResumenErrores f={fc} />
          <div className="grid-form">
            <Campo f={fc} name="actual" label="Contraseña actual" type="password" autoComplete="current-password" />
            <Campo f={fc} name="nueva" label="Nueva contraseña" type="password" autoComplete="new-password" ayuda="8 o más caracteres, con letras y números." />
            <Campo f={fc} name="repetir" label="Repetir nueva contraseña" type="password" autoComplete="new-password" />
          </div>
          <div className="acciones-form"><button type="submit" className="btn btn-primario">Guardar contraseña</button></div>
        </form>
      </section>
      <section aria-labelledby="t-notif">
        <h3 id="t-notif">Vista previa de notificaciones</h3>
        <p className="nota">
          Prueba cada variación. Las de éxito e información se cierran solas, los errores esperan a que los cierres, y todas se pueden cerrar con el botón ✕.
        </p>
        <div className="rejilla-toast">
          {pruebas.map((p) => (
            <div className="prueba" key={p.t}>
              <h4>{p.t}</h4>
              <p>{p.d}</p>
              <button type="button" className="btn btn-sm btn-secundario" onClick={p.f}>Probar {p.t.toLowerCase()}</button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
