/**
 * Convierte los precios congelados del modelo viejo al nuevo (FR-015a).
 *
 * Hasta ahora, al cobrar se guardaba en cada pliego el **precio por copia** y
 * el importe salía de multiplicarlo por los stickers colocados y por las
 * copias completas. Al pasar a cobrar por hoja, un solo número por copia ya no
 * describe el pliego: cada hoja del juego puede ir a un precio distinto.
 *
 * Así que se guarda directamente el importe del pliego entero, y esta función
 * lo calcula para los pedidos que ya se cobraron **con la fórmula vieja**, no
 * con la nueva. Es la diferencia entre conservar una factura y reescribirla.
 *
 * Se ejecuta a mano una vez por base de datos, y se puede repetir sin miedo:
 * solo toca los pliegos que aún no tienen el importe puesto.
 */

import { db } from "@/lib/db";
import { empaquetarEnHojas } from "@/lib/packing";

/** La separación con la que se cobraron esos pedidos, antes de los stickers sueltos. */
const SEPARACION_ANTIGUA_MM = 3;
/** El área de stickers con la que se cobraron, antes de medir las marcas de Silhouette. */
const AREA_ANTIGUA = { anchoMm: 277, altoMm: 390 } as const;

export async function migrarPrecioCongelado(): Promise<{ convertidos: number }> {
  const pendientes = await db.pliego.findMany({
    where: { precioPorCopiaCents: { not: null }, precioCongeladoCents: null },
    include: { disenos: { orderBy: { orden: "asc" } } },
  });

  const cambios = pendientes.map((pliego) => {
    // El mismo acomodo que veía el cliente: la cuenta vieja necesita saber
    // cuántas piezas entraron de verdad, no cuántas se pidieron.
    const { hojas } = empaquetarEnHojas(
      pliego.disenos.map((d) => ({
        id: d.id,
        anchoMm: d.anchoMm,
        altoMm: d.altoMm,
        copias: d.copias,
      })),
      {
        anchoHojaMm: AREA_ANTIGUA.anchoMm,
        altoHojaMm: AREA_ANTIGUA.altoMm,
        separacionMm: SEPARACION_ANTIGUA_MM,
      },
    );

    const stickersPorJuego = hojas.reduce((total, hoja) => total + hoja.colocadas.length, 0);

    return db.pliego.update({
      where: { id: pliego.id },
      data: {
        precioCongeladoCents:
          pliego.precioPorCopiaCents! * stickersPorJuego * pliego.copiasCompletas,
      },
    });
  });

  if (cambios.length > 0) await db.$transaction(cambios);

  return { convertidos: cambios.length };
}
