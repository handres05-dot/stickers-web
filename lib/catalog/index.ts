import { db } from "@/lib/db";

// FR-005: el catálogo que ve el cliente son los acabados activos. Un acabado
// desactivado desaparece para pedidos nuevos, pero sigue existiendo para los
// pliegos que ya lo referencian.
export function acabadosActivos() {
  return db.acabado.findMany({
    where: { activo: true },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
}

export function acabadoPorId(id: string) {
  return db.acabado.findFirst({ where: { id, activo: true } });
}
