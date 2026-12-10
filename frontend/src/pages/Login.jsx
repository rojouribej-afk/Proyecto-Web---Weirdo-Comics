import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Campo, ResumenErrores } from "../components/ui";
import { useToast } from "../components/Toast/toastContext";
import { inicioDeRol, useAuth } from "../hooks/auth";
import { useForm } from "../hooks/useForm";
import { usePageTitle } from "../hooks/usePageTitle";
import { esCorreo } from "../utils/format";

function validar(v) {
  const e = {};
  if (!v.correo.trim()) e.correo = "Escribe tu correo electrónico";
  else if (!esCorreo(v.correo)) e.correo = "Escribe un correo con formato usuario@dominio.com";
  if (!v.password) e.password = "Escribe tu contraseña";
  return e;
}

export default function Login() {
  usePageTitle("Iniciar sesión");
  const { entrar } = useAuth();
  const { showToast } = useToast();
  const navegar = useNavigate();
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const f = useForm({ correo: "", password: "" }, validar);

  const iniciar = f.enviar(async (v) => {
    setEnviando(true);
    showToast("loading", "Iniciando sesión…", "Verificando tus datos");
    try {
      const u = await entrar(v.correo.trim().toLowerCase(), v.password); // RN-003: el backend rechaza cuentas inactivas
      navegar(inicioDeRol(u.rol));
      showToast("success", "Sesión iniciada", `Bienvenido, ${u.nombre}`);
    } catch (err) {
      const inactiva = err.extra?.estado === 403;
      showToast("error", inactiva ? "Cuenta inactiva" : "No se pudo iniciar sesión", inactiva ? "Tu cuenta está inactiva. Pide a un administrador que la active." : err.message);
    } finally {
      setEnviando(false);
    }
  });

  return (
    <main className="acceso">
      <form className="login" onSubmit={iniciar} noValidate>
        <h1>WEIRDO COMICS</h1>
        <p className="subtitulo">Sistema de Gestión</p>

        <ResumenErrores f={f} />

        <Campo f={f} name="correo" label="Correo Electrónico" type="email" placeholder="usuario@example.com" autoComplete="username" inputMode="email" />

        <div className="campo">
          <label htmlFor="password">Contraseña</label>
          <div className="campo-clave">
            <input
              id="password" name="password" type={ver ? "text" : "password"} placeholder="••••••••" autoComplete="current-password"
              value={f.valores.password} onChange={f.cambiar} onBlur={f.tocar}
              aria-invalid={f.visibles.password ? "true" : undefined}
              aria-describedby={f.visibles.password ? "password-error" : undefined}
            />
            <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={ver}>
              {ver ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
          {f.visibles.password && <p id="password-error" className="campo__error">{f.visibles.password}</p>}
        </div>

        <button type="submit" className="btn btn-primario" disabled={enviando} aria-busy={enviando || undefined}>
          {enviando ? "Iniciando sesión…" : "Iniciar Sesión"}
        </button>

        <p className="recuperar">
          ¿Olvidaste tu contraseña?{" "}
          <button type="button" className="enlace" onClick={() =>
            showToast("info", "Recuperación no disponible", "Pide a un administrador que restablezca tu contraseña desde Usuarios.")}>
            Recuperar
          </button>
        </p>
      </form>
    </main>
  );
}
