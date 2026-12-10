# Weirdo Comics — Frontend React (v3 conectado al backend)

```bash
npm install
npm run dev        # http://localhost:5173 ; /api se redirige a http://localhost:4321 (VITE_PROXY para cambiarlo)
npm run build
```
Backend: `weirdo-comics-backend-v2` (`python run.py`, puerto de FLASK_PORT, por defecto 5000 → ajusta VITE_PROXY o usa 4321).
Roles: Administrador (todo), Cajero (Inicio, Ventas), Encargado de Almacén (Productos, Inventario, Proveedores, Pedidos). Reportes y Usuarios solo Administrador.

## Pruebas unitarias (Vitest)

```bash
npm install
npm test            # ejecuta todo una vez (vitest run)
npm run test:watch  # modo vigilancia
```

Cubren (60 pruebas): cliente API y errores (`src/api/client.test.js`), matriz de roles y guardas de ruta
(`src/hooks/auth.test.jsx`: Cajero y Almacén sin Dashboard ni Reportes), cálculos del POS — descuento 10 % con 5+ cómics,
IVA, cambio, stock (`src/utils/venta.test.js`), formato y estados de stock (`src/utils/format.test.js`), filtros de
Productos/Proveedores/Usuarios (`src/utils/filtros.test.js`) y validación de proveedores (`src/pages/Proveedores.test.js`).
Entorno: jsdom + Testing Library (`src/test/setup.js`).
