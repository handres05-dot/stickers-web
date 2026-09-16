import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// S-04: los tres acabados de lanzamiento, todos a 5,00 € por copia como
// valor de partida. El precio real se ajusta desde el panel de
// administración (FR-025), no aquí.
const ACABADOS = [
  { nombre: "Brillante", precioPorCopiaCents: 500, orden: 1 },
  { nombre: "Mate", precioPorCopiaCents: 500, orden: 2 },
  { nombre: "Holograma", precioPorCopiaCents: 500, orden: 3 },
];

async function main() {
  for (const acabado of ACABADOS) {
    await db.acabado.upsert({
      where: { nombre: acabado.nombre },
      // No se pisa el precio de un acabado que ya existe: si el
      // administrador lo cambió, volver a sembrar no debe revertirlo.
      update: { orden: acabado.orden },
      create: acabado,
    });
  }

  const total = await db.acabado.count();
  console.log(`Acabados en catálogo: ${total}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
