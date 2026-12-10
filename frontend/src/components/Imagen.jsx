import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";

/** Portada del producto (`imagen_url`). Si falta o falla la carga muestra un respaldo limpio (CP-06). */
export default function Imagen({ src, alt = "", tam = "md" }) {
  const [falla, setFalla] = useState(false);
  useEffect(() => setFalla(false), [src]);
  return (
    <span className={`portada portada--${tam}`}>
      {src && !falla ? (
        <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFalla(true)} />
      ) : (
        <span className="portada__respaldo" role="img" aria-label={alt ? `Sin imagen: ${alt}` : "Sin imagen"}>
          <ImageOff size={tam === "lg" ? 28 : 16} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}
