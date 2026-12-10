-- =====================================================================
--  semillas.sql  (Paso 1 / r2: bloque 3 de 3)
--  Datos de ejemplo: roles, usuarios (bcrypt), categorías, proveedores,
--  catálogo amplio de 58 productos con imagen_url, pedidos, 14 tickets de
--  venta con pago_venta y kardex. Idempotente (NOT EXISTS / INSERT IGNORE).
--  Las imágenes son URLs de internet (placehold.co) fáciles de reemplazar por
--  portadas reales; la UI muestra un respaldo visual si la imagen falla.
--  Credenciales demo: admin@weirdocomics.mx / Admin123!, caja1@... / Caja123!,
--  almacen@... / Almacen123!, temporal@... (inactivo) / Temp123!
-- =====================================================================
USE weirdo_comics;
SET NAMES utf8mb4;

INSERT IGNORE INTO rol (nombre) VALUES ('Administrador'), ('Cajero'), ('Encargado de Almacén');

INSERT INTO usuario (id_rol, nombre, email, password_hash, activo)
SELECT r.id_rol, t.nombre, t.email, t.ph, t.activo FROM (
SELECT 'Administrador' AS rol, 'Admin Weirdo' AS nombre, 'admin@weirdocomics.mx' AS email, '$2b$10$8eBawHu/BjAdkhwpbqIJZuCp7bXJSLZ7thi1kN2bPA6Wui39eqlJ2' AS ph, 1 AS activo
 UNION ALL SELECT 'Cajero' AS rol, 'Carlos Cajero' AS nombre, 'caja1@weirdocomics.mx' AS email, '$2b$10$5vIQoD.Cszdnc2yeCdIyme4b13bcz555y5aZzX0DBS7SObEc5i4xS' AS ph, 1 AS activo
 UNION ALL SELECT 'Cajero' AS rol, 'Sofía Ventas' AS nombre, 'caja2@weirdocomics.mx' AS email, '$2b$10$ntLkwRiPknPopQcQb.w8L.uKZRwal1.aWVEPxXxt4OmvdAKamI2BC' AS ph, 1 AS activo
 UNION ALL SELECT 'Encargado de Almacén' AS rol, 'Luis Almacén' AS nombre, 'almacen@weirdocomics.mx' AS email, '$2b$10$zM.wH48YaFD9ShmcXBfcp.hwWfKuXeWW1IfEtC3trp9khQ4xxwLmS' AS ph, 1 AS activo
 UNION ALL SELECT 'Cajero' AS rol, 'Usuario Temporal' AS nombre, 'temporal@weirdocomics.mx' AS email, '$2b$10$mWrTfMO9ruhS.ORXFZN5YOeon0gbZeZOy/NwJNrF35XFWxcACcrLG' AS ph, 0 AS activo
) t JOIN rol r ON r.nombre = t.rol
WHERE NOT EXISTS (SELECT 1 FROM usuario u WHERE u.email = t.email);

INSERT INTO categoria (nombre, tipo)
SELECT t.nombre, t.tipo FROM (
SELECT 'Superhéroes' AS nombre, 'Cómic' AS tipo
 UNION ALL SELECT 'Manga' AS nombre, 'Cómic' AS tipo
 UNION ALL SELECT 'Novela gráfica' AS nombre, 'Cómic' AS tipo
 UNION ALL SELECT 'Figuras' AS nombre, 'Artículo' AS tipo
 UNION ALL SELECT 'Playeras' AS nombre, 'Artículo' AS tipo
 UNION ALL SELECT 'Pósters' AS nombre, 'Artículo' AS tipo
 UNION ALL SELECT 'Accesorios' AS nombre, 'Artículo' AS tipo
) t WHERE NOT EXISTS (SELECT 1 FROM categoria c WHERE c.nombre = t.nombre);

INSERT INTO proveedor (nombre, rfc, telefono, email, direccion, activo)
SELECT t.nombre, t.rfc, t.tel, t.email, t.dir, 1 FROM (
SELECT 'Panini Comics México' AS nombre, 'PCM8501012A1' AS rfc, '5551002001' AS tel, 'ventas@panini.example.com' AS email, 'Av. Reforma 222, CDMX' AS dir
 UNION ALL SELECT 'Kamite Distribución' AS nombre, 'KDI9203154B2' AS rfc, '5551002002' AS tel, 'pedidos@kamite.example.com' AS email, 'Calle Insurgentes 450, CDMX' AS dir
 UNION ALL SELECT 'Collector Figures MX' AS nombre, 'CFM1106227C3' AS rfc, '4422003003' AS tel, 'contacto@collector.example.com' AS email, 'Blvd. Bernardo Quintana 110, Querétaro' AS dir
 UNION ALL SELECT 'Geek Merch Studio' AS nombre, 'GMS1507309D4' AS rfc, '4422004004' AS tel, 'ventas@geekmerch.example.com' AS email, 'Av. Zaragoza 85, Querétaro' AS dir
) t WHERE NOT EXISTS (SELECT 1 FROM proveedor p WHERE p.nombre = t.nombre);

INSERT INTO producto (id_categoria, isbn_codigo, titulo, autor_marca, imagen_url, costo, precio, stock, stock_minimo, stock_maximo, activo)
SELECT c.id_categoria, t.isbn, t.titulo, t.autor, t.img, t.costo, t.precio, t.stock, t.minimo, t.maximo, 1 FROM (
SELECT 'Superhéroes' AS cat, '978-607-4011-01' AS isbn, 'Batman: Year One' AS titulo, 'Frank Miller' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Batman%3A%20Year%20One' AS img, 180.00 AS costo, 320.00 AS precio, 15 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4012-02' AS isbn, 'Spider-Man: Blue' AS titulo, 'Jeph Loeb' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Spider-Man%3A%20Blue' AS img, 190.00 AS costo, 340.00 AS precio, 12 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4013-03' AS isbn, 'X-Men: Días del Futuro Pasado' AS titulo, 'Chris Claremont' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=X-Men%3A%20D%C3%ADas%20del%0AFuturo%20Pasado' AS img, 170.00 AS costo, 299.00 AS precio, 3 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4014-04' AS isbn, 'Daredevil: Born Again' AS titulo, 'Frank Miller' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Daredevil%3A%20Born%0AAgain' AS img, 175.00 AS costo, 310.00 AS precio, 9 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4015-05' AS isbn, 'Superman: Birthright' AS titulo, 'Mark Waid' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Superman%3A%0ABirthright' AS img, 165.00 AS costo, 289.00 AS precio, 11 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4016-06' AS isbn, 'Wonder Woman: Sangre' AS titulo, 'Brian Azzarello' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Wonder%20Woman%3A%0ASangre' AS img, 170.00 AS costo, 299.00 AS precio, 7 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4017-07' AS isbn, 'The Flash: Flashpoint' AS titulo, 'Geoff Johns' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=The%20Flash%3A%0AFlashpoint' AS img, 185.00 AS costo, 329.00 AS precio, 6 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4018-08' AS isbn, 'Iron Man: Extremis' AS titulo, 'Warren Ellis' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Iron%20Man%3A%0AExtremis' AS img, 180.00 AS costo, 319.00 AS precio, 10 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4019-09' AS isbn, 'Capitán América: El Soldado Invernal' AS titulo, 'Ed Brubaker' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Capit%C3%A1n%20Am%C3%A9rica%3A%0AEl%20Soldado%0AInvernal' AS img, 190.00 AS costo, 339.00 AS precio, 8 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4020-10' AS isbn, 'Avengers: Infinity Gauntlet' AS titulo, 'Jim Starlin' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Avengers%3A%0AInfinity%0AGauntlet' AS img, 200.00 AS costo, 359.00 AS precio, 5 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4021-11' AS isbn, 'Green Lantern: Renacimiento' AS titulo, 'Geoff Johns' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Green%20Lantern%3A%0ARenacimiento' AS img, 175.00 AS costo, 309.00 AS precio, 0 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Superhéroes' AS cat, '978-607-4022-12' AS isbn, 'Spider-Man: Un Día Más' AS titulo, 'J. Michael Straczynski' AS autor, 'https://placehold.co/300x420/1b2a49/ffd23f/png?text=Spider-Man%3A%20Un%0AD%C3%ADa%20M%C3%A1s' AS img, 150.00 AS costo, 269.00 AS precio, 13 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4021-01' AS isbn, 'Chainsaw Man Vol. 1' AS titulo, 'Tatsuki Fujimoto' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Chainsaw%20Man%0AVol.%201' AS img, 95.00 AS costo, 169.00 AS precio, 25 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4022-02' AS isbn, 'Jujutsu Kaisen Vol. 1' AS titulo, 'Gege Akutami' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Jujutsu%20Kaisen%0AVol.%201' AS img, 95.00 AS costo, 169.00 AS precio, 20 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4023-03' AS isbn, 'Berserk Maximum Vol. 1' AS titulo, 'Kentaro Miura' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Berserk%20Maximum%0AVol.%201' AS img, 210.00 AS costo, 369.00 AS precio, 2 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4024-04' AS isbn, 'One Piece Vol. 1' AS titulo, 'Eiichiro Oda' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=One%20Piece%20Vol.%201' AS img, 90.00 AS costo, 159.00 AS precio, 30 AS stock, 10 AS minimo, 100 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4025-05' AS isbn, 'Naruto Vol. 1' AS titulo, 'Masashi Kishimoto' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Naruto%20Vol.%201' AS img, 85.00 AS costo, 149.00 AS precio, 28 AS stock, 10 AS minimo, 100 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4026-06' AS isbn, 'Attack on Titan Vol. 1' AS titulo, 'Hajime Isayama' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Attack%20on%20Titan%0AVol.%201' AS img, 95.00 AS costo, 169.00 AS precio, 22 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4027-07' AS isbn, 'Death Note Vol. 1' AS titulo, 'Tsugumi Ohba' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Death%20Note%20Vol.%0A1' AS img, 90.00 AS costo, 159.00 AS precio, 18 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4028-08' AS isbn, 'Dragon Ball Vol. 1' AS titulo, 'Akira Toriyama' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Dragon%20Ball%20Vol.%0A1' AS img, 85.00 AS costo, 149.00 AS precio, 24 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4029-09' AS isbn, 'Fullmetal Alchemist Vol. 1' AS titulo, 'Hiromu Arakawa' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Fullmetal%0AAlchemist%20Vol.%201' AS img, 90.00 AS costo, 159.00 AS precio, 16 AS stock, 6 AS minimo, 60 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4030-10' AS isbn, 'Demon Slayer Vol. 1' AS titulo, 'Koyoharu Gotouge' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Demon%20Slayer%0AVol.%201' AS img, 95.00 AS costo, 169.00 AS precio, 21 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4031-11' AS isbn, 'My Hero Academia Vol. 1' AS titulo, 'Kohei Horikoshi' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=My%20Hero%20Academia%0AVol.%201' AS img, 95.00 AS costo, 169.00 AS precio, 19 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Manga' AS cat, '978-607-4032-12' AS isbn, 'Vagabond Vol. 1' AS titulo, 'Takehiko Inoue' AS autor, 'https://placehold.co/300x420/7a1f3d/ffffff/png?text=Vagabond%20Vol.%201' AS img, 120.00 AS costo, 209.00 AS precio, 7 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4031-01' AS isbn, 'Watchmen Edición Deluxe' AS titulo, 'Alan Moore' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=Watchmen%20Edici%C3%B3n%0ADeluxe' AS img, 350.00 AS costo, 599.00 AS precio, 8 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4032-02' AS isbn, 'V de Vendetta' AS titulo, 'Alan Moore' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=V%20de%20Vendetta' AS img, 280.00 AS costo, 489.00 AS precio, 6 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4033-03' AS isbn, 'Maus' AS titulo, 'Art Spiegelman' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=Maus' AS img, 260.00 AS costo, 449.00 AS precio, 5 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4034-04' AS isbn, 'Persépolis' AS titulo, 'Marjane Satrapi' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=Pers%C3%A9polis' AS img, 230.00 AS costo, 399.00 AS precio, 6 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4035-05' AS isbn, 'Sandman: Preludios y Nocturnos' AS titulo, 'Neil Gaiman' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=Sandman%3A%0APreludios%20y%0ANocturnos' AS img, 240.00 AS costo, 419.00 AS precio, 9 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4036-06' AS isbn, 'Batman: El Regreso del Caballero Oscuro' AS titulo, 'Frank Miller' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=Batman%3A%20El%0ARegreso%20del%0ACaballero%20Oscuro' AS img, 250.00 AS costo, 439.00 AS precio, 7 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4037-07' AS isbn, 'Sin City: Un Duro Adiós' AS titulo, 'Frank Miller' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=Sin%20City%3A%20Un%0ADuro%20Adi%C3%B3s' AS img, 230.00 AS costo, 399.00 AS precio, 4 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Novela gráfica' AS cat, '978-607-4038-08' AS isbn, 'Blankets' AS titulo, 'Craig Thompson' AS autor, 'https://placehold.co/300x420/2d2d2d/f2c14e/png?text=Blankets' AS img, 270.00 AS costo, 469.00 AS precio, 3 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-001' AS isbn, 'Figura Funko Pop Batman' AS titulo, 'Funko' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Funko%20Pop%0ABatman' AS img, 220.00 AS costo, 399.00 AS precio, 10 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-002' AS isbn, 'Figura Goku Super Saiyan' AS titulo, 'Bandai' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Goku%0ASuper%20Saiyan' AS img, 450.00 AS costo, 799.00 AS precio, 4 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-003' AS isbn, 'Figura Funko Pop Spider-Man' AS titulo, 'Funko' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Funko%20Pop%0ASpider-Man' AS img, 220.00 AS costo, 399.00 AS precio, 12 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-004' AS isbn, 'Figura Naruto Uzumaki' AS titulo, 'Banpresto' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Naruto%0AUzumaki' AS img, 380.00 AS costo, 689.00 AS precio, 5 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-005' AS isbn, 'Figura Luffy Gear 5' AS titulo, 'Bandai' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Luffy%0AGear%205' AS img, 420.00 AS costo, 759.00 AS precio, 3 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-006' AS isbn, 'Figura Funko Pop Darth Vader' AS titulo, 'Funko' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Funko%20Pop%0ADarth%20Vader' AS img, 230.00 AS costo, 419.00 AS precio, 8 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-007' AS isbn, 'Figura Iron Man Mark 85' AS titulo, 'Hot Toys' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Iron%20Man%0AMark%2085' AS img, 900.00 AS costo, 1599.00 AS precio, 2 AS stock, 2 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Figuras' AS cat, 'WC-FG-008' AS isbn, 'Figura Tanjiro Kamado' AS titulo, 'Aniplex' AS autor, 'https://placehold.co/300x420/0e6655/ffffff/png?text=Figura%20Tanjiro%0AKamado' AS img, 360.00 AS costo, 649.00 AS precio, 6 AS stock, 3 AS minimo, 30 AS maximo
 UNION ALL SELECT 'Playeras' AS cat, 'WC-PL-001' AS isbn, 'Playera Akatsuki Nube Roja L' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/5b2a86/ffffff/png?text=Playera%20Akatsuki%0ANube%20Roja%20L' AS img, 130.00 AS costo, 259.00 AS precio, 14 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Playeras' AS cat, 'WC-PL-002' AS isbn, 'Playera Batman Logo M' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/5b2a86/ffffff/png?text=Playera%20Batman%0ALogo%20M' AS img, 120.00 AS costo, 239.00 AS precio, 16 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Playeras' AS cat, 'WC-PL-003' AS isbn, 'Playera Spider-Man Telaraña L' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/5b2a86/ffffff/png?text=Playera%0ASpider-Man%0ATelara%C3%B1a%20L' AS img, 120.00 AS costo, 239.00 AS precio, 12 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Playeras' AS cat, 'WC-PL-004' AS isbn, 'Playera One Piece Jolly Roger M' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/5b2a86/ffffff/png?text=Playera%20One%0APiece%20Jolly%0ARoger%20M' AS img, 125.00 AS costo, 249.00 AS precio, 10 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Playeras' AS cat, 'WC-PL-005' AS isbn, 'Playera Attack on Titan Scout L' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/5b2a86/ffffff/png?text=Playera%20Attack%0Aon%20Titan%20Scout%20L' AS img, 125.00 AS costo, 249.00 AS precio, 2 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Playeras' AS cat, 'WC-PL-006' AS isbn, 'Playera Superman Clásica XL' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/5b2a86/ffffff/png?text=Playera%20Superman%0ACl%C3%A1sica%20XL' AS img, 120.00 AS costo, 239.00 AS precio, 9 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Pósters' AS cat, 'WC-PO-001' AS isbn, 'Póster Evangelion Unit-01' AS titulo, 'Weirdo Print' AS autor, 'https://placehold.co/300x420/b34700/ffffff/png?text=P%C3%B3ster%0AEvangelion%0AUnit-01' AS img, 60.00 AS costo, 149.00 AS precio, 18 AS stock, 6 AS minimo, 60 AS maximo
 UNION ALL SELECT 'Pósters' AS cat, 'WC-PO-002' AS isbn, 'Póster Spider-Verse' AS titulo, 'Weirdo Print' AS autor, 'https://placehold.co/300x420/b34700/ffffff/png?text=P%C3%B3ster%0ASpider-Verse' AS img, 55.00 AS costo, 139.00 AS precio, 20 AS stock, 6 AS minimo, 60 AS maximo
 UNION ALL SELECT 'Pósters' AS cat, 'WC-PO-003' AS isbn, 'Póster Batman: The Dark Knight' AS titulo, 'Weirdo Print' AS autor, 'https://placehold.co/300x420/b34700/ffffff/png?text=P%C3%B3ster%20Batman%3A%0AThe%20Dark%20Knight' AS img, 55.00 AS costo, 139.00 AS precio, 15 AS stock, 6 AS minimo, 60 AS maximo
 UNION ALL SELECT 'Pósters' AS cat, 'WC-PO-004' AS isbn, 'Póster Dragon Ball Z Colección' AS titulo, 'Weirdo Print' AS autor, 'https://placehold.co/300x420/b34700/ffffff/png?text=P%C3%B3ster%20Dragon%0ABall%20Z%20Colecci%C3%B3n' AS img, 60.00 AS costo, 149.00 AS precio, 14 AS stock, 6 AS minimo, 60 AS maximo
 UNION ALL SELECT 'Pósters' AS cat, 'WC-PO-005' AS isbn, 'Póster Berserk Eclipse' AS titulo, 'Weirdo Print' AS autor, 'https://placehold.co/300x420/b34700/ffffff/png?text=P%C3%B3ster%20Berserk%0AEclipse' AS img, 60.00 AS costo, 149.00 AS precio, 4 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Pósters' AS cat, 'WC-PO-006' AS isbn, 'Póster Akira Neo-Tokyo' AS titulo, 'Weirdo Print' AS autor, 'https://placehold.co/300x420/b34700/ffffff/png?text=P%C3%B3ster%20Akira%0ANeo-Tokyo' AS img, 65.00 AS costo, 159.00 AS precio, 11 AS stock, 6 AS minimo, 60 AS maximo
 UNION ALL SELECT 'Accesorios' AS cat, 'WC-AC-001' AS isbn, 'Fundas protectoras para cómic (50 pzs)' AS titulo, 'ComicGuard' AS autor, 'https://placehold.co/300x420/34495e/ffd23f/png?text=Fundas%0Aprotectoras%20para%0Ac%C3%B3mic%20%2850%20pzs%29' AS img, 70.00 AS costo, 139.00 AS precio, 25 AS stock, 8 AS minimo, 80 AS maximo
 UNION ALL SELECT 'Accesorios' AS cat, 'WC-AC-002' AS isbn, 'Cajas de archivo para cómics' AS titulo, 'ComicGuard' AS autor, 'https://placehold.co/300x420/34495e/ffd23f/png?text=Cajas%20de%20archivo%0Apara%20c%C3%B3mics' AS img, 150.00 AS costo, 279.00 AS precio, 9 AS stock, 4 AS minimo, 40 AS maximo
 UNION ALL SELECT 'Accesorios' AS cat, 'WC-AC-003' AS isbn, 'Marcapáginas magnético Pack 5' AS titulo, 'Weirdo Print' AS autor, 'https://placehold.co/300x420/34495e/ffd23f/png?text=Marcap%C3%A1ginas%0Amagn%C3%A9tico%20Pack%205' AS img, 25.00 AS costo, 59.00 AS precio, 40 AS stock, 10 AS minimo, 100 AS maximo
 UNION ALL SELECT 'Accesorios' AS cat, 'WC-AC-004' AS isbn, 'Mochila Weirdo Comics' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/34495e/ffd23f/png?text=Mochila%20Weirdo%0AComics' AS img, 280.00 AS costo, 499.00 AS precio, 6 AS stock, 3 AS minimo, 5 AS maximo
 UNION ALL SELECT 'Accesorios' AS cat, 'WC-AC-005' AS isbn, 'Taza Mapa de Gotham' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/34495e/ffd23f/png?text=Taza%20Mapa%20de%0AGotham' AS img, 85.00 AS costo, 169.00 AS precio, 13 AS stock, 5 AS minimo, 50 AS maximo
 UNION ALL SELECT 'Accesorios' AS cat, 'WC-AC-006' AS isbn, 'Llavero Pokébola Metálico' AS titulo, 'Weirdo Wear' AS autor, 'https://placehold.co/300x420/34495e/ffd23f/png?text=Llavero%20Pok%C3%A9bola%0AMet%C3%A1lico' AS img, 30.00 AS costo, 79.00 AS precio, 35 AS stock, 10 AS minimo, 100 AS maximo
) t JOIN categoria c ON c.nombre = t.cat
WHERE NOT EXISTS (SELECT 1 FROM producto p WHERE p.titulo = t.titulo OR p.isbn_codigo = t.isbn);

-- Pedidos de compra de ejemplo (uno por estado)
INSERT INTO pedido (id_proveedor, id_usuario, fecha, estado, fecha_entrega_esperada, fecha_recepcion)
SELECT pr.id_proveedor, u.id_usuario, DATE_SUB(NOW(), INTERVAL 12 DAY), 'Recibido', DATE_ADD(CURDATE(), INTERVAL -5 DAY), DATE_SUB(NOW(), INTERVAL 10 DAY)
FROM proveedor pr, usuario u WHERE pr.nombre = 'Panini Comics México' AND u.email = 'almacen@weirdocomics.mx'
AND (SELECT COUNT(*) FROM pedido) < 1;
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0), p.id_producto, 10, p.costo FROM producto p WHERE p.titulo = 'Batman: Year One'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0) AND d.id_producto = p.id_producto);
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0), p.id_producto, 5, p.costo FROM producto p WHERE p.titulo = 'Watchmen Edición Deluxe'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0) AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, u.id_usuario, 'Entrada', 10, CONCAT('Recepción pedido #', (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0)), DATE_SUB(NOW(), INTERVAL 10 DAY)
FROM producto p, usuario u WHERE p.titulo = 'Batman: Year One' AND u.email = 'almacen@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Recepción pedido #', (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0)));
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, u.id_usuario, 'Entrada', 5, CONCAT('Recepción pedido #', (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0)), DATE_SUB(NOW(), INTERVAL 10 DAY)
FROM producto p, usuario u WHERE p.titulo = 'Watchmen Edición Deluxe' AND u.email = 'almacen@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Recepción pedido #', (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 0)));
INSERT INTO pedido (id_proveedor, id_usuario, fecha, estado, fecha_entrega_esperada, fecha_recepcion)
SELECT pr.id_proveedor, u.id_usuario, DATE_SUB(NOW(), INTERVAL 3 DAY), 'Enviado', DATE_ADD(CURDATE(), INTERVAL 4 DAY), NULL
FROM proveedor pr, usuario u WHERE pr.nombre = 'Kamite Distribución' AND u.email = 'almacen@weirdocomics.mx'
AND (SELECT COUNT(*) FROM pedido) < 2;
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 1), p.id_producto, 15, p.costo FROM producto p WHERE p.titulo = 'Chainsaw Man Vol. 1'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 1) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 1) AND d.id_producto = p.id_producto);
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 1), p.id_producto, 10, p.costo FROM producto p WHERE p.titulo = 'Jujutsu Kaisen Vol. 1'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 1) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 1) AND d.id_producto = p.id_producto);
INSERT INTO pedido (id_proveedor, id_usuario, fecha, estado, fecha_entrega_esperada, fecha_recepcion)
SELECT pr.id_proveedor, u.id_usuario, DATE_SUB(NOW(), INTERVAL 1 DAY), 'Creado', DATE_ADD(CURDATE(), INTERVAL 6 DAY), NULL
FROM proveedor pr, usuario u WHERE pr.nombre = 'Collector Figures MX' AND u.email = 'almacen@weirdocomics.mx'
AND (SELECT COUNT(*) FROM pedido) < 3;
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 2), p.id_producto, 6, p.costo FROM producto p WHERE p.titulo = 'Figura Goku Super Saiyan'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 2) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 2) AND d.id_producto = p.id_producto);
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 2), p.id_producto, 4, p.costo FROM producto p WHERE p.titulo = 'Figura Luffy Gear 5'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 2) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 2) AND d.id_producto = p.id_producto);
INSERT INTO pedido (id_proveedor, id_usuario, fecha, estado, fecha_entrega_esperada, fecha_recepcion)
SELECT pr.id_proveedor, u.id_usuario, DATE_SUB(NOW(), INTERVAL 20 DAY), 'Recibido', DATE_ADD(CURDATE(), INTERVAL -13 DAY), DATE_SUB(NOW(), INTERVAL 18 DAY)
FROM proveedor pr, usuario u WHERE pr.nombre = 'Geek Merch Studio' AND u.email = 'almacen@weirdocomics.mx'
AND (SELECT COUNT(*) FROM pedido) < 4;
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 3), p.id_producto, 10, p.costo FROM producto p WHERE p.titulo = 'Playera Akatsuki Nube Roja L'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 3) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 3) AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, u.id_usuario, 'Entrada', 10, CONCAT('Recepción pedido #', (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 3)), DATE_SUB(NOW(), INTERVAL 18 DAY)
FROM producto p, usuario u WHERE p.titulo = 'Playera Akatsuki Nube Roja L' AND u.email = 'almacen@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Recepción pedido #', (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 3)));
INSERT INTO pedido (id_proveedor, id_usuario, fecha, estado, fecha_entrega_esperada, fecha_recepcion)
SELECT pr.id_proveedor, u.id_usuario, DATE_SUB(NOW(), INTERVAL 0 DAY), 'Creado', DATE_ADD(CURDATE(), INTERVAL 7 DAY), NULL
FROM proveedor pr, usuario u WHERE pr.nombre = 'Panini Comics México' AND u.email = 'almacen@weirdocomics.mx'
AND (SELECT COUNT(*) FROM pedido) < 5;
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 4), p.id_producto, 8, p.costo FROM producto p WHERE p.titulo = 'X-Men: Días del Futuro Pasado'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 4) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 4) AND d.id_producto = p.id_producto);
INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, costo_unitario)
SELECT (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 4), p.id_producto, 6, p.costo FROM producto p WHERE p.titulo = 'Green Lantern: Renacimiento'
AND (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 4) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.id_pedido = (SELECT id_pedido FROM pedido ORDER BY id_pedido LIMIT 1 OFFSET 4) AND d.id_producto = p.id_producto);

-- Tickets de venta (tickets T-000001..T-000014) con desglose, pagos y kardex
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000001', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 29 DAY), INTERVAL 10 HOUR), 320, 0, 0.00, 'Efectivo', 320.00, 350
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000001');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 320.00 FROM venta v, producto p
WHERE v.folio = 'T-000001' AND p.titulo = 'Batman: Year One'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000001' AND p.titulo = 'Batman: Year One'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 350 FROM venta v WHERE v.folio = 'T-000001'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000002', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 26 DAY), INTERVAL 12 HOUR), 338, 0, 0.00, 'Tarjeta', 338.00, 338.00
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000002');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 2, p.precio, 338.00 FROM venta v, producto p
WHERE v.folio = 'T-000002' AND p.titulo = 'Chainsaw Man Vol. 1'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 2, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000002' AND p.titulo = 'Chainsaw Man Vol. 1'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Tarjeta', 338.00 FROM venta v WHERE v.folio = 'T-000002'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Tarjeta');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000003', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 23 DAY), INTERVAL 17 HOUR), 399, 0, 63.84, 'Transferencia', 462.84, 462.84
FROM usuario u WHERE u.email = 'caja2@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000003');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 399.00 FROM venta v, producto p
WHERE v.folio = 'T-000003' AND p.titulo = 'Figura Funko Pop Batman'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000003' AND p.titulo = 'Figura Funko Pop Batman'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Transferencia', 462.84 FROM venta v WHERE v.folio = 'T-000003'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Transferencia');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000004', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 20 DAY), INTERVAL 11 HOUR), 845, 84.50, 0.00, 'Efectivo', 760.50, 800
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000004');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 5, p.precio, 845.00 FROM venta v, producto p
WHERE v.folio = 'T-000004' AND p.titulo = 'Chainsaw Man Vol. 1'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 5, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000004' AND p.titulo = 'Chainsaw Man Vol. 1'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 800 FROM venta v WHERE v.folio = 'T-000004'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000005', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 18 DAY), INTERVAL 13 HOUR), 599, 0, 0.00, 'Tarjeta', 599.00, 599.00
FROM usuario u WHERE u.email = 'caja2@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000005');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 599.00 FROM venta v, producto p
WHERE v.folio = 'T-000005' AND p.titulo = 'Watchmen Edición Deluxe'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000005' AND p.titulo = 'Watchmen Edición Deluxe'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Tarjeta', 599.00 FROM venta v WHERE v.folio = 'T-000005'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Tarjeta');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000006', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 15 DAY), INTERVAL 16 HOUR), 1193, 95.40, 38.24, 'Mixto', 1135.84, 1137
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000006');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 6, p.precio, 954.00 FROM venta v, producto p
WHERE v.folio = 'T-000006' AND p.titulo = 'One Piece Vol. 1'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 6, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000006' AND p.titulo = 'One Piece Vol. 1'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 239.00 FROM venta v, producto p
WHERE v.folio = 'T-000006' AND p.titulo = 'Playera Batman Logo M'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000006' AND p.titulo = 'Playera Batman Logo M'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Tarjeta', 567 FROM venta v WHERE v.folio = 'T-000006'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Tarjeta');
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 570 FROM venta v WHERE v.folio = 'T-000006'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000007', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 12 DAY), INTERVAL 14 HOUR), 437, 0, 22.24, 'Efectivo', 459.24, 500
FROM usuario u WHERE u.email = 'caja2@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000007');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 2, p.precio, 298.00 FROM venta v, producto p
WHERE v.folio = 'T-000007' AND p.titulo = 'Naruto Vol. 1'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 2, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000007' AND p.titulo = 'Naruto Vol. 1'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 139.00 FROM venta v, producto p
WHERE v.folio = 'T-000007' AND p.titulo = 'Póster Spider-Verse'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000007' AND p.titulo = 'Póster Spider-Verse'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 500 FROM venta v WHERE v.folio = 'T-000007'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000008', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 10 DAY), INTERVAL 18 HOUR), 798, 0, 127.68, 'Tarjeta', 925.68, 925.68
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000008');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 2, p.precio, 798.00 FROM venta v, producto p
WHERE v.folio = 'T-000008' AND p.titulo = 'Figura Funko Pop Spider-Man'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 2, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000008' AND p.titulo = 'Figura Funko Pop Spider-Man'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Tarjeta', 925.68 FROM venta v WHERE v.folio = 'T-000008'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Tarjeta');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000009', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 8 DAY), INTERVAL 12 HOUR), 757, 0, 54.08, 'Mixto', 811.08, 815
FROM usuario u WHERE u.email = 'caja2@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000009');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 419.00 FROM venta v, producto p
WHERE v.folio = 'T-000009' AND p.titulo = 'Sandman: Preludios y Nocturnos'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000009' AND p.titulo = 'Sandman: Preludios y Nocturnos'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 2, p.precio, 338.00 FROM venta v, producto p
WHERE v.folio = 'T-000009' AND p.titulo = 'Taza Mapa de Gotham'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 2, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000009' AND p.titulo = 'Taza Mapa de Gotham'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Tarjeta', 405 FROM venta v WHERE v.folio = 'T-000009'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Tarjeta');
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 410 FROM venta v WHERE v.folio = 'T-000009'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000010', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 6 DAY), INTERVAL 15 HOUR), 635, 0, 25.28, 'Efectivo', 660.28, 700
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000010');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 3, p.precio, 477.00 FROM venta v, producto p
WHERE v.folio = 'T-000010' AND p.titulo = 'Death Note Vol. 1'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 3, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000010' AND p.titulo = 'Death Note Vol. 1'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 2, p.precio, 158.00 FROM venta v, producto p
WHERE v.folio = 'T-000010' AND p.titulo = 'Llavero Pokébola Metálico'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 2, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000010' AND p.titulo = 'Llavero Pokébola Metálico'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 700 FROM venta v WHERE v.folio = 'T-000010'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000011', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 4 DAY), INTERVAL 11 HOUR), 499, 0, 79.84, 'Transferencia', 578.84, 578.84
FROM usuario u WHERE u.email = 'caja2@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000011');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 499.00 FROM venta v, producto p
WHERE v.folio = 'T-000011' AND p.titulo = 'Mochila Weirdo Comics'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000011' AND p.titulo = 'Mochila Weirdo Comics'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Transferencia', 578.84 FROM venta v WHERE v.folio = 'T-000011'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Transferencia');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000012', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 2 DAY), INTERVAL 17 HOUR), 984, 84.50, 22.24, 'Tarjeta', 921.74, 921.74
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000012');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 5, p.precio, 845.00 FROM venta v, producto p
WHERE v.folio = 'T-000012' AND p.titulo = 'Attack on Titan Vol. 1'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 5, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000012' AND p.titulo = 'Attack on Titan Vol. 1'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 139.00 FROM venta v, producto p
WHERE v.folio = 'T-000012' AND p.titulo = 'Fundas protectoras para cómic (50 pzs)'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000012' AND p.titulo = 'Fundas protectoras para cómic (50 pzs)'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Tarjeta', 921.74 FROM venta v WHERE v.folio = 'T-000012'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Tarjeta');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000013', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 1 DAY), INTERVAL 13 HOUR), 458, 0, 18.88, 'Efectivo', 476.88, 500
FROM usuario u WHERE u.email = 'caja2@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000013');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 1, p.precio, 340.00 FROM venta v, producto p
WHERE v.folio = 'T-000013' AND p.titulo = 'Spider-Man: Blue'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 1, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000013' AND p.titulo = 'Spider-Man: Blue'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 2, p.precio, 118.00 FROM venta v, producto p
WHERE v.folio = 'T-000013' AND p.titulo = 'Marcapáginas magnético Pack 5'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 2, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000013' AND p.titulo = 'Marcapáginas magnético Pack 5'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 500 FROM venta v WHERE v.folio = 'T-000013'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
INSERT INTO venta (id_usuario, folio, fecha, subtotal, descuento, impuestos, forma_pago, total, monto_pagado)
SELECT u.id_usuario, 'T-000014', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 0 DAY), INTERVAL 10 HOUR), 298, 0, 0.00, 'Efectivo', 298.00, 300
FROM usuario u WHERE u.email = 'caja1@weirdocomics.mx'
AND NOT EXISTS (SELECT 1 FROM venta v WHERE v.folio = 'T-000014');
INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
SELECT v.id_venta, p.id_producto, 2, p.precio, 298.00 FROM venta v, producto p
WHERE v.folio = 'T-000014' AND p.titulo = 'Dragon Ball Vol. 1'
AND NOT EXISTS (SELECT 1 FROM detalle_venta d WHERE d.id_venta = v.id_venta AND d.id_producto = p.id_producto);
INSERT INTO movimiento_inventario (id_producto, id_usuario, tipo, cantidad, motivo, fecha)
SELECT p.id_producto, v.id_usuario, 'Salida', 2, CONCAT('Venta ', v.folio), v.fecha FROM venta v, producto p
WHERE v.folio = 'T-000014' AND p.titulo = 'Dragon Ball Vol. 1'
AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m WHERE m.id_producto = p.id_producto AND m.motivo = CONCAT('Venta ', v.folio));
INSERT INTO pago_venta (id_venta, forma_pago, monto)
SELECT v.id_venta, 'Efectivo', 300 FROM venta v WHERE v.folio = 'T-000014'
AND NOT EXISTS (SELECT 1 FROM pago_venta x WHERE x.id_venta = v.id_venta AND x.forma_pago = 'Efectivo');
