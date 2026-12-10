# Weirdo Comics — Frontend React (v3 conectado al backend)

```bash
npm install
npm run dev        # http://localhost:5173 ; /api se redirige a http://localhost:4321 (VITE_PROXY para cambiarlo)
npm run build
```
Backend: `weirdo-comics-backend-v2` (`python run.py`, puerto de FLASK_PORT, por defecto 5000 → ajusta VITE_PROXY o usa 4321).
Roles: Administrador (todo), Cajero (Inicio, Ventas), Encargado de Almacén (Productos, Inventario, Proveedores, Pedidos). Reportes y Usuarios solo Administrador.
