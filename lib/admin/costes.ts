/**
 * Todo lo que escribe costes y catálogo desde el panel (FR-025, FR-040).
 *
 * Es el único sitio del que salen escrituras de coste. Vive en `lib/` y no en
 * `app/` para que se pueda probar: las server actions son una cáscara fina
 * que comprueba la sesión y llama aquí.
 *
 * **Aquí no se escribe jamás en `Pliego` ni en `Pedido`.** Eso es lo que
 * garantiza que mover un coste no toque un pedido ya cobrado (FR-015a).
 */

import { z } from "zod";
import { db } from "@/lib/db";

/** Las muestras de color que sabe pintar el catálogo. */
export const MUESTRAS = ["brillante", "mate", "holograma", "transparente", "papel"] as const;

export type Respuesta = { ok: true } | { ok: false; error: string };

const cents = z.number().int().min(0).max(1_000_000);
const piezas = z.number().int().min(1).max(9999);

const materialSchema = z.object({
  acabadoId: z.string().min(1).optional(),
  nombre: z.string().trim().min(1).max(40),
  descripcion: z.string().trim().max(200),
  muestra: z.enum(MUESTRAS),
  orden: z.number().int().min(0).max(99),
  activo: z.boolean(),

  materialCents: cents,
  tintaCents: cents,
  laminadoCents: cents,

  /**
   * Precio de una hoja, IVA incluido (SDD §6). Mínimo un céntimo: un
   * material a 0 € deja el pedido en un importe que la pasarela rechaza,
   * y el cliente solo ve un "inténtalo otra vez" que no va a funcionar.
   */
  precioHojaCents: cents.min(1),
});

/** Las once partidas del coste de una hoja, ver `lib/pricing/hoja.ts`. */
const tallerSchema = z.object({
  manoDeObraCents: cents,
  corteCentsPor100Piezas: cents,
  retirarCentsPor100Piezas: cents,
  embalajeCents: cents,
  energiaPor100HojasCents: cents,
  amortizacionPor100HojasCents: cents,
  mermaCents: cents,
  gastosGeneralesCents: cents,

  // Los tres tramos del suplemento de corte (SDD §6).
  corteTramo1Desde: piezas,
  corteTramo1Cents: cents,
  corteTramo2Desde: piezas,
  corteTramo2Cents: cents,
  corteTramo3Desde: piezas,
  corteTramo3Cents: cents,
}).refine(
  (t) => t.corteTramo1Desde < t.corteTramo2Desde && t.corteTramo2Desde < t.corteTramo3Desde,
  { message: "Los tramos de corte tienen que ir de menos piezas a más." },
);

function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Hay algo que no cuadra en lo que has escrito.";
}

/** Crea o edita un material con sus costes y su forma de poner precio. */
export async function guardarMaterial(entrada: unknown): Promise<Respuesta> {
  const leido = materialSchema.safeParse(entrada);
  if (!leido.success) return { ok: false, error: primerError(leido.error) };

  const { acabadoId, ...datos } = leido.data;

  const repetido = await db.acabado.findFirst({
    where: { nombre: datos.nombre, ...(acabadoId ? { id: { not: acabadoId } } : {}) },
  });
  if (repetido) return { ok: false, error: "Ya hay un material con ese nombre." };

  if (!acabadoId) {
    await db.acabado.create({ data: datos });
    return { ok: true };
  }

  const material = await db.acabado.findUnique({ where: { id: acabadoId } });
  if (!material) return { ok: false, error: "Ese material ya no existe." };

  await db.acabado.update({ where: { id: acabadoId }, data: datos });
  return { ok: true };
}

/** Lo saca del catálogo sin borrarlo: los pedidos ya pagados lo siguen citando. */
export async function archivarMaterial(acabadoId: string): Promise<Respuesta> {
  const material = await db.acabado.findUnique({ where: { id: acabadoId } });
  if (!material) return { ok: false, error: "Ese material ya no existe." };

  await db.acabado.update({ where: { id: acabadoId }, data: { activo: false } });
  return { ok: true };
}

/** Solo borra de verdad uno que ningún pedido haya usado nunca. */
export async function borrarMaterial(acabadoId: string): Promise<Respuesta> {
  const enUso = await db.pliego.count({ where: { acabadoId } });
  if (enUso > 0) {
    return {
      ok: false,
      error: `Hay ${enUso} ${enUso === 1 ? "pliego" : "pliegos"} con este material. Archívalo en vez de borrarlo.`,
    };
  }

  await db.acabado.delete({ where: { id: acabadoId } });
  return { ok: true };
}

/** Cambia las once partidas del coste de una hoja, iguales para todo material. */
export async function guardarTaller(entrada: unknown): Promise<Respuesta> {
  const leido = tallerSchema.safeParse(entrada);
  if (!leido.success) return { ok: false, error: primerError(leido.error) };

  await db.ajustes.upsert({
    where: { id: 1 },
    update: leido.data,
    create: { id: 1, ...leido.data },
  });
  return { ok: true };
}
