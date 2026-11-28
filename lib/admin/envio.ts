/**
 * Lo que escribe el panel de Envío: tarifas por forma de envío (FR-018).
 *
 * Separado de los costes y el precio de la hoja a propósito (2026-09-22):
 * son dos negocios distintos y no comparten pantalla ni prueba. Vive en
 * `lib/` y no en `app/` para que se pueda probar: las server actions son una
 * cáscara fina que comprueba la sesión y llama aquí.
 *
 * **Aquí no se escribe jamás en `Pliego` ni en `Pedido`.** Eso es lo que
 * garantiza que mover una tarifa no toque un pedido ya cobrado.
 */

import { z } from "zod";
import { db } from "@/lib/db";
import { leerTramosPeso } from "@/lib/shipping/tarifas";

export type Respuesta = { ok: true } | { ok: false; error: string };

const cents = z.number().int().min(0).max(1_000_000);

const envioSchema = z.object({
  metodoId: z.string().min(1),
  precioBaseCents: cents,
  pliegosIncluidos: z.number().int().min(1).max(9999),
  precioPorPliegoExtraCents: cents,
  /** "gramos:céntimos" separados por comas, o vacío para tarifa por hojas. */
  tramosPeso: z
    .string()
    .trim()
    .max(300)
    .refine((t) => {
      try {
        leerTramosPeso(t);
        return true;
      } catch {
        return false;
      }
    }, "Los tramos de peso no se entienden: escribe gramos:céntimos separados por comas.")
    .optional(),
  diasMin: z.number().int().min(0).max(60),
  diasMax: z.number().int().min(0).max(60),
  activo: z.boolean(),
});

function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Hay algo que no cuadra en lo que has escrito.";
}

/** Cambia las tarifas de una forma de envío ya existente. */
export async function guardarMetodoEnvio(entrada: unknown): Promise<Respuesta> {
  const leido = envioSchema.safeParse(entrada);
  if (!leido.success) return { ok: false, error: primerError(leido.error) };

  const { metodoId, ...datos } = leido.data;
  if (datos.diasMax < datos.diasMin) {
    return { ok: false, error: "El plazo máximo no puede ser menor que el mínimo." };
  }

  const metodo = await db.metodoEnvio.findUnique({ where: { id: metodoId } });
  if (!metodo) return { ok: false, error: "Esa forma de envío ya no existe." };

  await db.metodoEnvio.update({ where: { id: metodoId }, data: datos });
  return { ok: true };
}
