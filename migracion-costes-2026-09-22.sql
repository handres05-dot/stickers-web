-- Pone al día la tabla "Ajustes" de producción (Neon) con el nuevo panel de
-- Costes. Generado el 2026-09-22.
--
-- Cómo se usa: entrar en neon.tech -> proyecto tiendaweb6 -> rama production
-- -> pestaña "SQL Editor", pegar TODO esto y darle a Run.
--
-- Es solo esta tabla, y solo tiene una fila (id = 1): las seis columnas
-- viejas de "mano de obra por tiempo" y "merma/generales en %" se quitan, y
-- entran las ocho nuevas de partidas sueltas. Todas llevan un valor de
-- partida (DEFAULT) para que la fila no se quede sin datos.
--
-- No toca ninguna otra tabla. No afecta a pedidos ya pagados: el precio de
-- un pedido pagado queda congelado aparte (Pliego.precioCongeladoCents) y
-- no vuelve a mirar esta tabla nunca.

ALTER TABLE "Ajustes" DROP COLUMN "costeHoraTallerCents",
DROP COLUMN "embalajeHojaCents",
DROP COLUMN "mermaPorMil",
DROP COLUMN "overheadPorMil",
DROP COLUMN "segundosPorHoja",
DROP COLUMN "segundosPorSticker",
ADD COLUMN     "corteCentsPor100Piezas" INTEGER NOT NULL DEFAULT 150,
ADD COLUMN     "embalajeCents" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "gastosGeneralesCents" INTEGER NOT NULL DEFAULT 23,
ADD COLUMN     "manoDeObraCents" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "mermaCents" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "retirarCentsPor100Piezas" INTEGER NOT NULL DEFAULT 42;

-- Comprobación: tiene que devolver un solo 1.
SELECT COUNT(*) AS filas_ajustes FROM "Ajustes";
