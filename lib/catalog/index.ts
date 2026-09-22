import { db } from "@/lib/db";

/**
 * El catálogo que ve el cliente son los materiales activos (FR-005). Uno
 * desactivado desaparece para pedidos nuevos, pero sigue existiendo para los
 * pliegos que ya lo referencian.
 */
export function acabadosActivos() {
  return db.acabado.findMany({
    where: { activo: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

export function acabadoPorId(id: string) {
  return db.acabado.findFirst({ where: { id, activo: true } });
}

/**
 * La hoja más barata del catálogo, para el "desde X €" de la home.
 *
 * Es el precio mínimo de hoja, no una media ni una estimación: es lo menos
 * que puede costar un pliego, pase lo que pase. Prometer menos que eso sería
 * prometer lo que no se cumple.
 */
export async function precioDesdeCents(): Promise<number | null> {
  const barato = await db.acabado.findFirst({
    where: { activo: true },
    orderBy: { precioMinimoHojaCents: "asc" },
    select: { precioMinimoHojaCents: true },
  });

  return barato?.precioMinimoHojaCents ?? null;
}
