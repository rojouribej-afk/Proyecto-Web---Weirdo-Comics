import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo /api se redirige al backend Flask (mismo origen → la cookie de sesión funciona).
// Cambia el destino con VITE_PROXY (por defecto http://localhost:4321, el puerto del .env del backend).
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: "./",
  test: { environment: "jsdom", globals: true, setupFiles: "./src/test/setup.js", css: false },
  server: { proxy: { "/api": { target: process.env.VITE_PROXY || "http://localhost:4321", changeOrigin: true } } },
}));
