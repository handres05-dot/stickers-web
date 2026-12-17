/**
 * Lo que escribe el bloque "Pedidos por cantidad" del panel (17-12-2026).
 *
 * Igual que el resto de costes: vive en `lib/` para que las pruebas lleguen,
 * y la server action solo comprueba la sesión. Aquí no se toca ningún
 * pedido: cambiar la escalera de descuentos no mueve un importe ya cobrado,
 * porque los pliegos pagados llevan su precio congelado (FR-015a).
 */

import { z } from "zod";
import { db } from "@/lib/db";
import type { Respuesta } from "@/lib/admin/costes";
import {
  MAX_TAMANOS,
  TAMANO_MAX_MM,
  TAMANO_MIN_MM,
  escribirTamanos,
  leerTamanos,
} from "@/lib/cantidad/ajustes";

const hojas = z.number().int().min(1).max(999);
/** El descuento, en por mil. El tope es 90 %: regalarlo no es un precio. */
const porMil = z.number().int().min(0).max(900);

const cantidadSchema = z
  .object({
    activa: z.boolean(),
    tamanosMm: z
      .array(z.number().int().min(TAMANO_MIN_MM).max(TAMANO_MAX_MM))
      .min(1, "Deja al menos un tamaño.")
      .max(MAX_TAMANOS),
    minimoHojas: hojas,
    volumenTramo1Desde: hojas,
    volumenTramo1PorMil: porMil,
    volumenTramo2Desde: hojas,
    volumenTramo2PorMil: porMil,
    volumenTramo3Desde: hojas,
    volumenTramo3PorMil: porMil,
    volumenTramo4Desde: hojas,
    volumenTramo4PorMil: porMil,
  })
  .refine((datos) => leerTamanos(escribirTamanos(datos.tamanosMm)).length > 0, {
    message: `Los tamaños van de ${TAMANO_MIN_MM / 10} a ${TAMANO_MAX_MM / 10} cm.`,
  })
  .refine(
    (datos) =>
      datos.volumenTramo1Desde <= datos.volumenTramo2Desde &&
      datos.volumenTramo2Desde <= datos.volumenTramo3Desde &&
      datos.volumenTramo3Desde <= datos.volumenTramo4Desde,
    { message: "Cada tramo tiene que empezar en más hojas que el anterior." },
  )
  .refine(
    (datos) =>
      datos.volumenTramo1PorMil <= datos.volumenTramo2PorMil &&
      datos.volumenTramo2PorMil <= datos.volumenTramo3PorMil &&
      datos.volumenTramo3PorMil <= datos.volumenTramo4PorMil,
    { message: "Un tramo de más hojas no puede descontar menos que el anterior." },
  );

export type EntradaCantidad = z.input<typeof cantidadSchema>;

export async function guardarCantidad(entrada: unknown): Promise<Respuesta> {
  const leido = cantidadSchema.safeParse(entrada);
  if (!leido.success) {
    return {
      ok: false,
      error: leido.error.issues[0]?.message ?? "Hay algo que no cuadra en lo que has escrito.",
    };
  }

  const { tamanosMm, ...resto } = leido.data;
  const datos = { ...resto, tamanosMm: escribirTamanos(tamanosMm) };

  try {
    await db.ajustesCantidad.upsert({
      where: { id: 1 },
      update: datos,
      create: { id: 1, ...datos },
    });
  } catch (error) {
    console.error("[cantidad] no se pudo guardar AjustesCantidad:", error);
    return {
      ok: false,
      error:
        "La tabla de pedidos por cantidad todavía no existe en esta base de datos. Mira DESPLIEGUE.md.",
    };
  }

  return { ok: true };
}
