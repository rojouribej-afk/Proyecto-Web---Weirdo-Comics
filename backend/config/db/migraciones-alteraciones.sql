-- =====================================================================
--  migraciones-alteraciones.sql  (Paso 1 / r2: bloque 2 de 3)
--  Alteraciones sobre estructura-base.sql. Idempotente: cada cambio se
--  registra en schema_migrations vía el helper _mig(); se puede re-ejecutar.
--  Incluye: direccion, pago_venta (+Mixto), FK restrict, imagen_url,
--  isbn/autor, desglose de venta, fecha_recepcion, requiere_cambio_clave,
--  procedimientos almacenados y permisos del usuario de aplicación.
--  Compatible MySQL 8.0.19+ / MariaDB 10.6+. Ejecutar con utf8mb4.
-- =====================================================================
USE weirdo_comics;

DROP PROCEDURE IF EXISTS _mig;
DELIMITER $$
CREATE PROCEDURE _mig(IN p_version VARCHAR(20), IN p_sql TEXT)
BEGIN
  -- Si el cambio ya existe (columna 1060, índice 1061, tabla 1050, constraint 1826/1022 duplicados)
  -- se considera aplicado: nunca falla ni toca datos.
  DECLARE CONTINUE HANDLER FOR 1060, 1061, 1050, 1826, 1022 SET @_mig_ya_existia = 1;
  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = p_version) THEN
    SET @_mig_sql = p_sql;
    PREPARE _mig_stmt FROM @_mig_sql;
    EXECUTE _mig_stmt;
    DEALLOCATE PREPARE _mig_stmt;
    INSERT INTO schema_migrations (version) VALUES (p_version);
  END IF;
END$$
DELIMITER ;

-- 001: proveedor.direccion (DN-05)
CALL _mig('001', 'ALTER TABLE proveedor ADD COLUMN direccion VARCHAR(200) NULL AFTER email');

-- 002: pago_venta y forma de pago Mixto (DEC-03)
CALL _mig('002a', 'CREATE TABLE IF NOT EXISTS pago_venta (id_pago INT AUTO_INCREMENT PRIMARY KEY, id_venta INT NOT NULL, forma_pago VARCHAR(20) NOT NULL, monto DECIMAL(10,2) NOT NULL, CONSTRAINT fk_pago_venta FOREIGN KEY (id_venta) REFERENCES venta (id_venta), CONSTRAINT ck_pago_forma CHECK (forma_pago IN (''Efectivo'', ''Tarjeta'', ''Transferencia'')), CONSTRAINT ck_pago_monto CHECK (monto > 0)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
CALL _mig('002b', 'ALTER TABLE venta DROP CONSTRAINT ck_venta_pago');
CALL _mig('002c', 'ALTER TABLE venta ADD CONSTRAINT ck_venta_pago CHECK (forma_pago IN (''Efectivo'', ''Tarjeta'', ''Transferencia'', ''Mixto''))');

-- 004: detalle_pedido -> pedido sin ON DELETE CASCADE (R-B7)
CALL _mig('004a', 'ALTER TABLE detalle_pedido DROP FOREIGN KEY fk_dped_pedido');
CALL _mig('004b', 'ALTER TABLE detalle_pedido ADD CONSTRAINT fk_dped_pedido FOREIGN KEY (id_pedido) REFERENCES pedido (id_pedido)');

-- 007: producto.imagen_url (r2)
CALL _mig('007', 'ALTER TABLE producto ADD COLUMN imagen_url VARCHAR(500) NULL AFTER titulo');

-- 008: producto.isbn_codigo (único, RN-006) y autor_marca
CALL _mig('008a', 'ALTER TABLE producto ADD COLUMN isbn_codigo VARCHAR(50) NULL AFTER id_categoria, ADD COLUMN autor_marca VARCHAR(100) NULL AFTER titulo');
CALL _mig('008b', 'ALTER TABLE producto ADD CONSTRAINT uq_producto_isbn UNIQUE (isbn_codigo)');

-- 009: desglose de venta (DN-02): subtotal, descuento, impuestos
CALL _mig('009', 'ALTER TABLE venta ADD COLUMN subtotal DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER fecha, ADD COLUMN descuento DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER subtotal, ADD COLUMN impuestos DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER descuento');

-- 010: pedido.fecha_recepcion (RN-011)
CALL _mig('010', 'ALTER TABLE pedido ADD COLUMN fecha_recepcion DATETIME NULL AFTER estado');

-- 011: usuario.requiere_cambio_clave (CU-9)
CALL _mig('011', 'ALTER TABLE usuario ADD COLUMN requiere_cambio_clave TINYINT(1) NOT NULL DEFAULT 0 AFTER activo');

-- 012: proveedor.rfc (RFC/CNT único, 6-13 alfanuméricos)
CALL _mig('012a', 'ALTER TABLE proveedor ADD COLUMN rfc VARCHAR(13) NULL AFTER nombre');
CALL _mig('012b', 'ALTER TABLE proveedor ADD CONSTRAINT uq_proveedor_rfc UNIQUE (rfc)');

-- 013: pedido.fecha_entrega_esperada y observaciones
CALL _mig('013', 'ALTER TABLE pedido ADD COLUMN fecha_entrega_esperada DATE NULL AFTER estado, ADD COLUMN observaciones VARCHAR(200) NULL AFTER fecha_entrega_esperada');

-- 014: producto.stock_maximo (estado Excedido)
CALL _mig('014', 'ALTER TABLE producto ADD COLUMN stock_maximo INT NULL AFTER stock_minimo');

-- 015: marca de versión de procedimientos (motivo obligatorio en sp_ajustar_inventario)
CALL _mig('015', 'SELECT 1');

DROP PROCEDURE IF EXISTS _mig;

-- =====================================================================
--  Procedimientos almacenados transaccionales (DEC-06). Se recrean siempre.
-- =====================================================================
DROP PROCEDURE IF EXISTS sp_registrar_venta;
DROP PROCEDURE IF EXISTS sp_recibir_pedido;
DROP PROCEDURE IF EXISTS sp_ajustar_inventario;
DROP PROCEDURE IF EXISTS sp_desactivar_proveedor;
DROP PROCEDURE IF EXISTS sp_desactivar_usuario;

DELIMITER $$

-- Reglas: carrito agrupado por producto (sin duplicados), stock con bloqueo (RN-007),
-- 10% de descuento SOLO al subtotal de cómics si hay >= 5 unidades de cómic y
-- 16% de IVA SOLO al subtotal de artículos (DN-02). Pagos: no-efectivo nunca
-- genera cambio ni excede el saldo; el cambio sale solo del efectivo (DEC-03).
CREATE PROCEDURE sp_registrar_venta(
  IN p_id_usuario INT,
  IN p_forma_pago VARCHAR(20),
  IN p_monto_pagado DECIMAL(10,2),
  IN p_detalles JSON,
  IN p_pagos JSON
)
BEGIN
  DECLARE v_id_venta INT;
  DECLARE v_folio VARCHAR(20);
  DECLARE v_next_num INT;
  DECLARE v_sub_comic DECIMAL(10,2) DEFAULT 0;
  DECLARE v_sub_art DECIMAL(10,2) DEFAULT 0;
  DECLARE v_uni_comic INT DEFAULT 0;
  DECLARE v_subtotal DECIMAL(10,2) DEFAULT 0;
  DECLARE v_descuento DECIMAL(10,2) DEFAULT 0;
  DECLARE v_impuestos DECIMAL(10,2) DEFAULT 0;
  DECLARE v_total DECIMAL(10,2) DEFAULT 0;
  DECLARE v_pagado DECIMAL(10,2) DEFAULT 0;
  DECLARE v_noefectivo DECIMAL(10,2) DEFAULT 0;
  DECLARE v_efectivo DECIMAL(10,2) DEFAULT 0;
  DECLARE v_formas INT DEFAULT 0;
  DECLARE v_n INT DEFAULT 0;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    DROP TEMPORARY TABLE IF EXISTS tmp_venta_lineas;
    DROP TEMPORARY TABLE IF EXISTS tmp_venta_pagos;
    RESIGNAL;
  END;

  DROP TEMPORARY TABLE IF EXISTS tmp_venta_lineas;
  DROP TEMPORARY TABLE IF EXISTS tmp_venta_pagos;
  CREATE TEMPORARY TABLE tmp_venta_lineas (id_producto INT PRIMARY KEY, cantidad INT NOT NULL);
  CREATE TEMPORARY TABLE tmp_venta_pagos (forma_pago VARCHAR(20) NOT NULL, monto DECIMAL(10,2) NOT NULL);

  START TRANSACTION;

  IF p_forma_pago NOT IN ('Efectivo', 'Tarjeta', 'Transferencia', 'Mixto') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Forma de pago inválida';
  END IF;

  INSERT INTO tmp_venta_lineas (id_producto, cantidad)
  SELECT jt.id_producto, SUM(jt.cantidad)
  FROM JSON_TABLE(p_detalles, '$[*]' COLUMNS (
    id_producto INT PATH '$.id_producto',
    cantidad INT PATH '$.cantidad'
  )) jt
  WHERE jt.id_producto IS NOT NULL
  GROUP BY jt.id_producto;

  SELECT COUNT(*) INTO v_n FROM tmp_venta_lineas;
  IF v_n = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La venta debe contener al menos un producto';
  END IF;
  IF EXISTS (SELECT 1 FROM tmp_venta_lineas WHERE cantidad IS NULL OR cantidad <= 0) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cantidad inválida en una línea de venta';
  END IF;

  -- Bloqueo de filas de producto para evitar sobreventa concurrente
  SELECT COUNT(*) INTO v_n
  FROM producto p INNER JOIN tmp_venta_lineas t ON t.id_producto = p.id_producto
  FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM tmp_venta_lineas t
    LEFT JOIN producto p ON p.id_producto = t.id_producto AND p.activo = 1
    WHERE p.id_producto IS NULL
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Producto inexistente o inactivo';
  END IF;

  IF EXISTS (
    SELECT 1 FROM tmp_venta_lineas t
    INNER JOIN producto p ON p.id_producto = t.id_producto
    WHERE p.stock < t.cantidad
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stock insuficiente para uno o más productos';
  END IF;

  SELECT COALESCE(SUM(CASE WHEN c.tipo = 'Cómic' THEN p.precio * t.cantidad END), 0),
         COALESCE(SUM(CASE WHEN c.tipo = 'Artículo' THEN p.precio * t.cantidad END), 0),
         COALESCE(SUM(CASE WHEN c.tipo = 'Cómic' THEN t.cantidad END), 0)
    INTO v_sub_comic, v_sub_art, v_uni_comic
  FROM tmp_venta_lineas t
  INNER JOIN producto p ON p.id_producto = t.id_producto
  INNER JOIN categoria c ON c.id_categoria = p.id_categoria;

  SET v_subtotal = v_sub_comic + v_sub_art;
  IF v_uni_comic >= 5 THEN
    SET v_descuento = ROUND(v_sub_comic * 0.10, 2);
  END IF;
  SET v_impuestos = ROUND(v_sub_art * 0.16, 2);
  SET v_total = v_subtotal - v_descuento + v_impuestos;

  -- Pagos
  IF p_forma_pago = 'Mixto' THEN
    INSERT INTO tmp_venta_pagos (forma_pago, monto)
    SELECT jp.forma_pago, jp.monto
    FROM JSON_TABLE(p_pagos, '$[*]' COLUMNS (
      forma_pago VARCHAR(20) PATH '$.forma_pago',
      monto DECIMAL(10,2) PATH '$.monto'
    )) jp;
    SELECT COUNT(DISTINCT forma_pago) INTO v_formas FROM tmp_venta_pagos;
    IF v_formas < 2 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El pago Mixto requiere al menos dos formas de pago distintas';
    END IF;
  ELSE
    INSERT INTO tmp_venta_pagos (forma_pago, monto) VALUES (p_forma_pago, p_monto_pagado);
  END IF;

  IF EXISTS (SELECT 1 FROM tmp_venta_pagos WHERE monto IS NULL OR monto <= 0
             OR forma_pago NOT IN ('Efectivo', 'Tarjeta', 'Transferencia')) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Monto o forma de pago inválidos en el cobro';
  END IF;

  SELECT COALESCE(SUM(monto), 0),
         COALESCE(SUM(CASE WHEN forma_pago <> 'Efectivo' THEN monto END), 0),
         COALESCE(SUM(CASE WHEN forma_pago = 'Efectivo' THEN monto END), 0)
    INTO v_pagado, v_noefectivo, v_efectivo
  FROM tmp_venta_pagos;

  IF v_pagado < v_total THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El monto pagado es menor al total de la venta';
  END IF;
  IF v_noefectivo > v_total THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Tarjeta/Transferencia no pueden exceder el saldo; el cambio solo aplica al efectivo';
  END IF;

  SELECT COALESCE(MAX(CAST(SUBSTRING(folio, 3) AS UNSIGNED)), 0) + 1 INTO v_next_num
  FROM venta FOR UPDATE;
  SET v_folio = CONCAT('T-', LPAD(v_next_num, 6, '0'));

  INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
  VALUES (p_id_usuario, v_folio, NOW(), v_subtotal, v_descuento, v_impuestos, p_forma_pago, v_total, v_pagado);
  SET v_id_venta = LAST_INSERT_ID();

  INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
  SELECT v_id_venta, p.id_producto, t.cantidad, p.precio, ROUND(p.precio * t.cantidad, 2)
  FROM tmp_venta_lineas t INNER JOIN producto p ON p.id_producto = t.id_producto;

  UPDATE producto p INNER JOIN tmp_venta_lineas t ON t.id_producto = p.id_producto
  SET p.stock = p.stock - t.cantidad;

  INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
  SELECT t.id_producto, p_id_usuario, 'Salida', t.cantidad, CONCAT('Venta ', v_folio), NOW()
  FROM tmp_venta_lineas t;

  INSERT INTO pago_venta (id_venta, forma_pago, monto)
  SELECT v_id_venta, forma_pago, monto FROM tmp_venta_pagos;

  COMMIT;
  DROP TEMPORARY TABLE IF EXISTS tmp_venta_lineas;
  DROP TEMPORARY TABLE IF EXISTS tmp_venta_pagos;

  SELECT v_id_venta AS id_venta, v_folio AS folio, v_subtotal AS subtotal,
         v_descuento AS descuento, v_impuestos AS impuestos, v_total AS total,
         v_pagado AS monto_pagado, ROUND(v_pagado - v_total, 2) AS cambio;
END$$

-- RN-011: solo un pedido 'Enviado' puede recibirse; suma stock y crea kardex.
CREATE PROCEDURE sp_recibir_pedido(IN p_id_pedido INT, IN p_id_usuario INT)
BEGIN
  DECLARE v_estado VARCHAR(20);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT estado INTO v_estado FROM pedido WHERE id_pedido = p_id_pedido FOR UPDATE;

  IF v_estado IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El pedido no existe';
  END IF;
  IF v_estado = 'Recibido' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El pedido ya fue recibido previamente';
  END IF;
  IF v_estado <> 'Enviado' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Solo se puede recibir un pedido en estado Enviado';
  END IF;

  UPDATE producto p
  INNER JOIN detalle_pedido dp ON dp.id_producto = p.id_producto
  SET p.stock = p.stock + dp.cantidad
  WHERE dp.id_pedido = p_id_pedido;

  INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
  SELECT dp.id_producto, p_id_usuario, 'Entrada', dp.cantidad, CONCAT('Recepción pedido #', p_id_pedido), NOW()
  FROM detalle_pedido dp WHERE dp.id_pedido = p_id_pedido;

  UPDATE pedido SET estado = 'Recibido', fecha_recepcion = NOW() WHERE id_pedido = p_id_pedido;

  COMMIT;
  SELECT p_id_pedido AS id_pedido, 'Recibido' AS estado;
END$$

CREATE PROCEDURE sp_ajustar_inventario(
  IN p_id_producto INT, IN p_id_usuario INT, IN p_tipo VARCHAR(20),
  IN p_cantidad INT, IN p_motivo VARCHAR(200)
)
BEGIN
  DECLARE v_stock INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  IF p_tipo NOT IN ('Entrada', 'Salida', 'Ajuste') OR p_cantidad IS NULL OR p_cantidad <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Tipo de movimiento o cantidad inválida';
  END IF;

  IF p_motivo IS NULL OR TRIM(p_motivo) = '' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El motivo del ajuste es obligatorio';
  END IF;

  SELECT stock INTO v_stock FROM producto WHERE id_producto = p_id_producto AND activo = 1 FOR UPDATE;

  IF v_stock IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Producto no encontrado o inactivo';
  END IF;

  IF p_tipo = 'Salida' THEN
    IF v_stock < p_cantidad THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stock insuficiente para realizar la salida';
    END IF;
    UPDATE producto SET stock = stock - p_cantidad WHERE id_producto = p_id_producto;
  ELSE
    UPDATE producto SET stock = stock + p_cantidad WHERE id_producto = p_id_producto;
  END IF;

  INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
  VALUES (p_id_producto, p_id_usuario, p_tipo, p_cantidad, NULLIF(TRIM(p_motivo), ''), NOW());

  COMMIT;
  SELECT id_producto, stock FROM producto WHERE id_producto = p_id_producto;
END$$

-- RN-012: no desactivar proveedor con pedidos Creado/Enviado.
CREATE PROCEDURE sp_desactivar_proveedor(IN p_id_proveedor INT)
BEGIN
  DECLARE v_pendientes INT DEFAULT 0;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT COUNT(*) INTO v_pendientes FROM pedido
  WHERE id_proveedor = p_id_proveedor AND estado IN ('Creado', 'Enviado');

  IF v_pendientes > 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se puede desactivar el proveedor: tiene pedidos en curso';
  END IF;

  UPDATE proveedor SET activo = 0 WHERE id_proveedor = p_id_proveedor;
  IF ROW_COUNT() = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proveedor no encontrado o ya inactivo';
  END IF;

  COMMIT;
  SELECT p_id_proveedor AS id_proveedor, 0 AS activo;
END$$

-- R-B8: no desactivar al último Administrador activo.
CREATE PROCEDURE sp_desactivar_usuario(IN p_id_usuario INT)
BEGIN
  DECLARE v_rol VARCHAR(50);
  DECLARE v_activo TINYINT;
  DECLARE v_admins INT DEFAULT 0;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT r.nombre, u.activo INTO v_rol, v_activo
  FROM usuario u INNER JOIN rol r ON r.id_rol = u.id_rol
  WHERE u.id_usuario = p_id_usuario FOR UPDATE;

  IF v_rol IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Usuario no encontrado';
  END IF;

  IF v_rol = 'Administrador' AND v_activo = 1 THEN
    SELECT COUNT(*) INTO v_admins
    FROM usuario u INNER JOIN rol r ON r.id_rol = u.id_rol
    WHERE r.nombre = 'Administrador' AND u.activo = 1;
    IF v_admins <= 1 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se puede desactivar al último administrador activo';
    END IF;
  END IF;

  UPDATE usuario SET activo = 0 WHERE id_usuario = p_id_usuario;

  COMMIT;
  SELECT p_id_usuario AS id_usuario, 0 AS activo;
END$$

DELIMITER ;

-- =====================================================================
--  Permisos del usuario de aplicación (mínimo privilegio, CP-15).
--  Cambia la contraseña antes de ejecutar a mano; check_db.py la sustituye
--  por DB_PASSWORD. Historial: solo SELECT + INSERT.
-- =====================================================================
-- @@PERMISOS-INICIO
CREATE USER IF NOT EXISTS 'weirdo_app'@'%' IDENTIFIED BY 'CAMBIA_ESTA_CLAVE';
ALTER USER 'weirdo_app'@'%' IDENTIFIED BY 'CAMBIA_ESTA_CLAVE';
GRANT SELECT, INSERT, UPDATE ON weirdo_comics.rol            TO 'weirdo_app'@'%';
GRANT SELECT, INSERT, UPDATE ON weirdo_comics.usuario        TO 'weirdo_app'@'%';
GRANT SELECT, INSERT, UPDATE ON weirdo_comics.categoria      TO 'weirdo_app'@'%';
GRANT SELECT, INSERT, UPDATE ON weirdo_comics.producto       TO 'weirdo_app'@'%';
GRANT SELECT, INSERT, UPDATE ON weirdo_comics.proveedor      TO 'weirdo_app'@'%';
GRANT SELECT, INSERT, UPDATE ON weirdo_comics.pedido         TO 'weirdo_app'@'%';
GRANT SELECT, INSERT, UPDATE ON weirdo_comics.detalle_pedido TO 'weirdo_app'@'%';
GRANT SELECT, INSERT ON weirdo_comics.venta                 TO 'weirdo_app'@'%';
GRANT SELECT, INSERT ON weirdo_comics.detalle_venta         TO 'weirdo_app'@'%';
GRANT SELECT, INSERT ON weirdo_comics.pago_venta            TO 'weirdo_app'@'%';
GRANT SELECT, INSERT ON weirdo_comics.movimiento_inventario TO 'weirdo_app'@'%';
GRANT SELECT ON weirdo_comics.schema_migrations TO 'weirdo_app'@'%';
GRANT EXECUTE ON weirdo_comics.* TO 'weirdo_app'@'%';
FLUSH PRIVILEGES;
-- @@PERMISOS-FIN
