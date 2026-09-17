import { db } from "@/lib/db";

// FR-005: el catálogo que ve el cliente son los acabados activos. Un acabado
// desactivado desaparece para pedidos nuevos, pero sigue existiendo para los
// pliegos que ya lo referencian.
export function acabadosActivos() {
  return db.acabado.findMany({
    where: { activo: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
    include: { tramos: { orderBy: { desdeStickers: "asc" } } },
  });
}

export function acabadoPorId(id: string) {
  return db.acabado.findFirst({
    where: { id, activo: true },
    include: { tramos: { orderBy: { desdeStickers: "asc" } } },
  });
}

/** El precio más bajo del catálogo, para el "desde X €" de la home. */
export async function precioDesdeCents(): Promise<number | null> {
  const barato = await db.tramoPrecio.findFirst({
    where: { acabado: { activo: true } },
    orderBy: { precioPorCopiaCents: "asc" },
  });
  return barato?.precioPorCopiaCents ?? null;
}
