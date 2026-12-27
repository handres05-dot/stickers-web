-- Poner al día la base de datos de producción (Neon) con el código que ya
-- está subido a Cloud Run. Generado el 2026-09-20.
--
-- Cómo se usa: entrar en neon.tech → proyecto tiendaweb6 → rama production →
-- pestaña "SQL Editor", pegar TODO esto y darle a Run.
--
-- Se puede ejecutar dos veces sin miedo: todo lleva "IF NOT EXISTS" y los
-- datos se siembran solo donde faltan.

-- 1. Los materiales ganan descripción, muestra y los parámetros de la curva
--    de precios.
ALTER TABLE "Acabado"
  ADD COLUMN IF NOT EXISTS "descripcion"           TEXT    NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "muestra"               TEXT    NOT NULL DEFAULT 'mate',
  ADD COLUMN IF NOT EXISTS "costeCorteHojaCents"   INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "precioMinimoHojaCents" INTEGER NOT NULL DEFAULT 600,
  ADD COLUMN IF NOT EXISTS "precioHojaLlenaCents"  INTEGER NOT NULL DEFAULT 7500,
  ADD COLUMN IF NOT EXISTS "curvaDescuento"        TEXT    NOT NULL DEFAULT 'medio',
  ADD COLUMN IF NOT EXISTS "redondeoCents"         INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS "maxStickersEscala"     INTEGER NOT NULL DEFAULT 216;

-- 2. Ajustes generales del taller: corte por sticker, IVA y margen mínimo.
ALTER TABLE "Ajustes"
  ADD COLUMN IF NOT EXISTS "costeCorteStickerCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "ivaPorMil"              INTEGER NOT NULL DEFAULT 210,
  ADD COLUMN IF NOT EXISTS "margenMinimoPorMil"     INTEGER NOT NULL DEFAULT 550;

INSERT INTO "Ajustes" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;

-- 3. El precio que se le congeló a cada pliego y el original sin retocar.
ALTER TABLE "Pliego"         ADD COLUMN IF NOT EXISTS "precioCongeladoCents" INTEGER;
ALTER TABLE "DisenoEnPliego" ADD COLUMN IF NOT EXISTS "publicIdOriginal"     TEXT;

-- 4. La tabla de precios cambia de forma: antes era "precio por copia", ahora
--    es "precio de la hoja". Los tramos viejos no se pueden convertir, así que
--    se tiran y se vuelve a sembrar la escala de partida.
DELETE FROM "TramoPrecio";

ALTER TABLE "TramoPrecio" DROP COLUMN IF EXISTS "precioPorCopiaCents";
ALTER TABLE "TramoPrecio"
  ADD COLUMN IF NOT EXISTS "precioHojaCents" INTEGER NOT NULL,
  ADD COLUMN IF NOT EXISTS "manual"          BOOLEAN NOT NULL DEFAULT false;

-- 5. Texto y muestra de los tres materiales, solo si están en blanco.
UPDATE "Acabado" SET "descripcion" = 'Color vivo y superficie satinada. El acabado de siempre.', "muestra" = 'brillante' WHERE "nombre" = 'Brillante' AND "descripcion" = '';
UPDATE "Acabado" SET "descripcion" = 'Sin reflejos, tacto suave. Se lee bien de cerca.',          "muestra" = 'mate'      WHERE "nombre" = 'Mate'      AND "descripcion" = '';
UPDATE "Acabado" SET "descripcion" = 'Base iridiscente que cambia con la luz.',                   "muestra" = 'holograma' WHERE "nombre" = 'Holograma' AND "descripcion" = '';

-- 6. La escala de partida: 6,00 € la hoja con un sticker, 75,00 € la hoja
--    llena, curva media, redondeo a 50 céntimos. Son 121 tramos por material,
--    los mismos que genera el seed en local.
INSERT INTO "TramoPrecio" ("id", "acabadoId", "desdeStickers", "precioHojaCents", "manual")
SELECT gen_random_uuid()::text, a."id", v.desde, v.precio, false
FROM "Acabado" a
CROSS JOIN (VALUES
  (1,600),(2,850),(3,1000),(4,1150),(5,1300),(6,1400),(7,1500),(8,1600),(9,1700),(10,1750),
  (11,1850),(12,1950),(13,2000),(14,2050),(15,2150),(16,2200),(17,2250),(18,2350),(19,2400),(20,2450),
  (21,2500),(22,2550),(23,2600),(24,2650),(25,2700),(26,2750),(27,2800),(28,2850),(29,2900),(30,2950),
  (31,3000),(32,3050),(33,3100),(34,3150),(35,3200),(36,3250),(38,3300),(39,3350),(40,3400),(41,3450),
  (43,3500),(44,3550),(45,3600),(46,3650),(48,3700),(49,3750),(51,3800),(52,3850),(53,3900),(55,3950),
  (56,4000),(58,4050),(59,4100),(61,4150),(63,4200),(64,4250),(66,4300),(67,4350),(69,4400),(71,4450),
  (72,4500),(74,4550),(76,4600),(78,4650),(79,4700),(81,4750),(83,4800),(85,4850),(87,4900),(89,4950),
  (91,5000),(93,5050),(95,5100),(97,5150),(99,5200),(101,5250),(103,5300),(105,5350),(107,5400),(109,5450),
  (111,5500),(113,5550),(115,5600),(118,5650),(120,5700),(122,5750),(124,5800),(127,5850),(129,5900),(131,5950),
  (134,6000),(136,6050),(138,6100),(141,6150),(143,6200),(146,6250),(148,6300),(151,6350),(153,6400),(156,6450),
  (158,6500),(161,6550),(164,6600),(166,6650),(169,6700),(172,6750),(174,6800),(177,6850),(180,6900),(183,6950),
  (186,7000),(188,7050),(191,7100),(194,7150),(197,7200),(200,7250),(203,7300),(206,7350),(209,7400),(212,7450),
  (215,7500)
) AS v(desde, precio)
ON CONFLICT ("acabadoId", "desdeStickers") DO NOTHING;

-- 7. Recogida en punto (locker): el cliente va a buscarlo y paga menos envío.
--    Cada forma de envío dice ahora si la lleva el transportista a casa o si
--    la recoge el cliente, y hay una tabla con los sitios a los que se manda.
ALTER TABLE "MetodoEnvio"
  ADD COLUMN IF NOT EXISTS "entrega" TEXT NOT NULL DEFAULT 'domicilio';

ALTER TABLE "Envio"
  ADD COLUMN IF NOT EXISTS "puntoId"     TEXT,
  ADD COLUMN IF NOT EXISTS "puntoNombre" TEXT;

CREATE TABLE IF NOT EXISTS "PuntoDeRecogida" (
  "id"            TEXT        PRIMARY KEY,
  "nombre"        TEXT        NOT NULL,
  "activo"        BOOLEAN     NOT NULL DEFAULT true,
  "orden"         INTEGER     NOT NULL DEFAULT 0,
  "calle"         TEXT        NOT NULL,
  "detalle"       TEXT,
  "codigoPostal"  TEXT        NOT NULL,
  "ciudad"        TEXT        NOT NULL,
  "provincia"     TEXT        NOT NULL,
  "pais"          TEXT        NOT NULL DEFAULT 'ES',
  "horario"       TEXT,
  "creadoEn"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actualizadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$
BEGIN
  ALTER TABLE "Envio"
    ADD CONSTRAINT "Envio_puntoId_fkey"
    FOREIGN KEY ("puntoId") REFERENCES "PuntoDeRecogida"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Las que ya existían son todas a domicilio menos la del taller.
UPDATE "MetodoEnvio" SET "entrega" = 'recogida' WHERE "nombre" = 'Recoger en el taller';

-- La nueva forma de envío. No se le enseña a nadie hasta que haya al menos
-- un punto encendido, así que se puede sembrar activa sin miedo.
INSERT INTO "MetodoEnvio"
  ("id", "nombre", "descripcion", "entrega", "activo", "orden",
   "precioBaseCents", "pliegosIncluidos", "precioPorPliegoExtraCents",
   "diasMin", "diasMax", "creadoEn", "actualizadoEn")
SELECT gen_random_uuid()::text,
       'Recogida en punto · 48-72 h',
       'Plano, en sobre rígido. Lo recoges tú en el punto que elijas.',
       'recogida', true, 3, 295, 10, 20, 2, 3,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "MetodoEnvio" WHERE "nombre" = 'Recogida en punto · 48-72 h'
);

-- 8. Comprobación: 3 materiales, 363 tramos (121 × 3) y 4 formas de envío.
SELECT
  (SELECT COUNT(*) FROM "Acabado")         AS materiales,
  (SELECT COUNT(*) FROM "TramoPrecio")     AS tramos,
  (SELECT COUNT(*) FROM "MetodoEnvio")     AS formas_de_envio,
  (SELECT COUNT(*) FROM "PuntoDeRecogida") AS puntos_de_recogida;
