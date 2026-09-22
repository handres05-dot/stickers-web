/**
 * Los puntos de recogida, escritos desde el panel (FR-018a).
 *
 * Vive en `lib/` y no en `app/` por el mismo motivo que `envio.ts`: aquí
 * llegan las pruebas, y a las server actions no. La cáscara de `app/` solo
 * comprueba la sesión y llama a esto.
 *
 * La lista es corta a propósito. No es un directorio de todos los lockers
 * de España: son los sitios a los que este taller manda de verdad, y por
 * eso los escribe el dueño uno a uno en vez de bajarlos de ninguna parte.
 */

import { z } from "zod";
import { db } from "@/lib/db";
import { esCodigoPostalValido, provinciaDeDireccion } from "@/lib/shipping";
import type { Respuesta } from "./envio";

const puntoSchema = z.object({
  puntoId: z.string().min(1).optional(),
  nombre: z
    .string()
    .trim()
    .min(3, { message: "Ponle un nombre que el cliente reconozca al llegar." })
    .max(80),
  calle: z.string().trim().min(3, { message: "Falta la calle del punto." }).max(200),
  detalle: z.string().trim().max(100),
  codigoPostal: z
    .string()
    .trim()
    .refine(esCodigoPostalValido, { message: "Ese código postal no existe en España." }),
  ciudad: z.string().trim().min(2, { message: "Falta la ciudad del punto." }).max(120),
  horario: z.string().trim().max(80),
  orden: z.number().int().min(0).max(99),
  activo: z.boolean(),
});

export type EntradaPunto = z.infer<typeof puntoSchema>;

/**
 * Crea o edita un punto de recogida.
 *
 * La provincia no se pregunta: sale del código postal y del municipio,
 * igual que en el formulario del cliente. Un campo menos que rellenar y un
 * error menos que cometer.
 */
export async function guardarPuntoDeRecogida(entrada: unknown): Promise<Respuesta> {
  const leido = puntoSchema.safeParse(entrada);
  if (!leido.success) return { ok: false, error: primerError(leido.error) };

  const { puntoId, detalle, horario, ...resto } = leido.data;
  const provincia = await provinciaDeDireccion(resto.codigoPostal, resto.ciudad);

  const datos = {
    ...resto,
    codigoPostal: resto.codigoPostal.trim(),
    detalle: detalle.length > 0 ? detalle : null,
    horario: horario.length > 0 ? horario : null,
    provincia,
  };

  if (!puntoId) {
    await db.puntoDeRecogida.create({ data: datos });
    return { ok: true };
  }

  const punto = await db.puntoDeRecogida.findUnique({ where: { id: puntoId } });
  if (!punto) return { ok: false, error: "Ese punto de recogida ya no existe." };

  await db.puntoDeRecogida.update({ where: { id: puntoId }, data: datos });
  return { ok: true };
}

/**
 * Borra un punto, y solo si no lo ha usado ningún pedido.
 *
 * Se cuenta antes en vez de dejar que salte la clave ajena: el error de
 * Prisma es ilegible, y aquí hace falta una frase que diga qué hacer en su
 * lugar. Apagarlo hace el mismo trabajo sin romper nada: desaparece de la
 * tienda y los pedidos viejos siguen diciendo adónde fueron.
 */
export async function borrarPuntoDeRecogida(puntoId: string): Promise<Respuesta> {
  const punto = await db.puntoDeRecogida.findUnique({ where: { id: puntoId } });
  if (!punto) return { ok: false, error: "Ese punto de recogida ya no existe." };

  const pedidos = await db.envio.count({ where: { puntoId } });
  if (pedidos > 0) {
    return {
      ok: false,
      error: `«${punto.nombre}» está en ${pedidos} ${pedidos === 1 ? "pedido" : "pedidos"}. Apágalo en vez de borrarlo: así desaparece de la tienda y los pedidos siguen enteros.`,
    };
  }

  await db.puntoDeRecogida.delete({ where: { id: puntoId } });
  return { ok: true };
}

function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Hay algo que no cuadra en lo que has escrito.";
}
