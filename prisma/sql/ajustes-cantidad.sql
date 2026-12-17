-- "Stickers por cantidad" (17-12-2026): la tabla de sus ajustes.
--
-- Se puede aplicar con `prisma db push` desde el ordenador de Julio (ver
-- DESPLIEGUE.md), o pegando esto en la consola SQL de Neon, que es más
-- rápido y no toca ninguna otra tabla. Mientras no exista, la tienda
-- funciona igual: el producto se queda apagado.

CREATE TABLE IF NOT EXISTS "AjustesCantidad" (
  "id"                    INTEGER      NOT NULL DEFAULT 1,
  "activa"                BOOLEAN      NOT NULL DEFAULT false,
  "tamanosMm"             TEXT         NOT NULL DEFAULT '30,50,70,100',
  "minimoHojas"           INTEGER      NOT NULL DEFAULT 1,
  "volumenTramo1Desde"    INTEGER      NOT NULL DEFAULT 2,
  "volumenTramo1PorMil"   INTEGER      NOT NULL DEFAULT 0,
  "volumenTramo2Desde"    INTEGER      NOT NULL DEFAULT 5,
  "volumenTramo2PorMil"   INTEGER      NOT NULL DEFAULT 0,
  "volumenTramo3Desde"    INTEGER      NOT NULL DEFAULT 10,
  "volumenTramo3PorMil"   INTEGER      NOT NULL DEFAULT 0,
  "volumenTramo4Desde"    INTEGER      NOT NULL DEFAULT 25,
  "volumenTramo4PorMil"   INTEGER      NOT NULL DEFAULT 0,
  "actualizadoEn"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AjustesCantidad_pkey" PRIMARY KEY ("id")
);
