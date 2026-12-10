/** Impresión de tickets/comprobantes tipo recibo: ancho fijo de 80 mm y alto igual al contenido (sin A4). */
const CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{width:80mm;padding:3mm 4mm;color:#000;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;line-height:1.35}
.ticket{border:0;max-width:none;margin:0;padding:0;font-size:11px;background:#fff}
.ticket h4{text-align:center;margin:0 0 2px;letter-spacing:.08em;font-size:14px}
.ticket__sub{text-align:center;margin:0 0 6px;color:#333}
.ticket hr{border:0;border-top:1px dashed #000;margin:6px 0}
.ticket__fila{display:flex;justify-content:space-between;gap:8px}
.ticket__fila span:last-child{text-align:right}
.ticket__fila--total{font-weight:700;font-size:13px}
.ticket__linea{margin:2px 0;word-break:break-word}
.ticket__pie{text-align:center;margin:8px 0 0}
`;

export function construirHtmlTicket(el) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Ticket</title>
<style id="pagina">@page{size:80mm 200mm;margin:0}</style><style>${CSS}</style></head>
<body>${el.outerHTML}
<script>
  // El alto de la página se ajusta al contenido (80 mm de ancho x alto medido)
  (function(){var h=Math.ceil(document.body.scrollHeight*25.4/96)+4;
  document.getElementById('pagina').textContent='@page{size:80mm '+h+'mm;margin:0}';})();
</script></body></html>`;
}
if (typeof window !== "undefined") window.__construirHtmlTicket = construirHtmlTicket;

export function imprimirTicket(el) {
  if (!el) return;
  const f = document.createElement("iframe");
  f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(f);
  f.onload = () => {
    setTimeout(() => {
      f.contentWindow.focus();
      f.contentWindow.print();
      setTimeout(() => f.remove(), 2000);
    }, 100);
  };
  f.srcdoc = construirHtmlTicket(el);
}
