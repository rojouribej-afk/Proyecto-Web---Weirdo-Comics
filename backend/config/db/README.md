# Base de datos — 3 bloques (r2)

Ejecutar en este orden (todos idempotentes, MySQL 8.0.19+/MariaDB 10.6+, utf8mb4):

1. `estructura-base.sql`   — crea `weirdo_comics` y las tablas núcleo.
2. `migraciones-alteraciones.sql` — `direccion`, `pago_venta` (+Mixto), FK restrict, `imagen_url`, `isbn_codigo`/`autor_marca`, desglose de venta, `fecha_recepcion`, `requiere_cambio_clave`, procedimientos `sp_*` y permisos de `weirdo_app` (cambia `CAMBIA_ESTA_CLAVE`).
3. `semillas.sql`          — roles, usuarios demo (bcrypt), 58 productos con `imagen_url`, pedidos y 14 tickets.

Manual: `mysql --default-character-set=utf8mb4 -uroot -p < estructura-base.sql` (y así con los demás).
Automático: `python run.py` ejecuta `config/check_db.py`; `python config/reset_db.py -y` recrea todo (solo pruebas).

Usuarios demo: admin@weirdocomics.mx / Admin123!, caja1@weirdocomics.mx / Caja123!, almacen@weirdocomics.mx / Almacen123!, temporal@weirdocomics.mx (inactivo) / Temp123!
