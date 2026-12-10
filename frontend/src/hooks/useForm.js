import { useEffect, useRef, useState } from "react";
import { useToast } from "../components/Toast/toastContext";

/**
 * Formularios: se valida al salir del campo y al enviar, nunca mientras se escribe
 * (salvo para quitar un error que ya se mostró). El botón de enviar no se deshabilita:
 * al presionarlo con errores aparece el resumen y el foco va a él.
 */
export function useForm(inicial, validar) {
  const { showToast } = useToast();
  const [base, setBase] = useState(inicial);
  const [valores, setValores] = useState(inicial);
  const [tocados, setTocados] = useState({});
  const [errServidor, setErrServidor] = useState({});
  const [enviado, setEnviado] = useState(false);
  const [intentos, setIntentos] = useState(0);
  const resumenRef = useRef(null);

  const errores = { ...validar(valores), ...errServidor };
  const visibles = Object.fromEntries(Object.entries(errores).filter(([k]) => enviado || tocados[k]));
  const sucio = JSON.stringify(valores) !== JSON.stringify(base);

  useEffect(() => {
    if (intentos) resumenRef.current?.focus();
  }, [intentos]);

  const cambiar = (e) => {
    const { name, value } = e.target;
    setValores((v) => ({ ...v, [name]: value }));
    setErrServidor((s) => (s[name] ? { ...s, [name]: undefined } : s));
  };
  const mostrarErrores = () => setEnviado(true);
  const tocar = (e) => setTocados((t) => ({ ...t, [e.target.name]: true }));
  const poner = (cambios) => setValores((v) => ({ ...v, ...cambios }));

  const reset = (nuevos) => {
    const destino = nuevos ?? inicial;
    setBase(destino);
    setValores(destino);
    setTocados({});
    setErrServidor({});
    setEnviado(false);
  };

  /** Descarta lo escrito; si había cambios, ofrece "Deshacer" (restaura lo descartado). */
  const cancelar = (destino) => {
    if (!sucio) return reset(destino);
    const previo = valores;
    reset(destino);
    showToast("info", "Cambios descartados", "El formulario volvió a su estado inicial.", {
      action: { label: "Deshacer", onClick: () => setValores(previo) },
    });
  };

  const enviar = (fn) => async (e) => {
    e.preventDefault();
    setEnviado(true);
    if (Object.keys(validar(valores)).length) return setIntentos((i) => i + 1);
    await fn(valores);
  };

  /** Error que solo puede conocer el servidor (duplicados): se muestra junto al campo. */
  const errorDeServidor = (campo, mensaje) => {
    setEnviado(true);
    setErrServidor((s) => ({ ...s, [campo]: mensaje }));
    setTimeout(() => document.getElementById(campo)?.focus(), 0);
  };

  return { valores, errores, visibles, enviado, sucio, cambiar, tocar, mostrarErrores, poner, reset, cancelar, enviar, errorDeServidor, resumenRef };
}
