import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// S-04: los tres acabados de lanzamiento. El precio arranca en un tramo
// único de 5,00 € por copia para cualquier cantidad; los escalones por
// cantidad y los costes se ajustan desde el panel (FR-015, FR-040), no aquí.
const ACABADOS = [
  { nombre: "Brillante", orden: 1 },
  { nombre: "Mate", orden: 2 },
  { nombre: "Holograma", orden: 3 },
];

const PRECIO_INICIAL_CENTS = 500;

async function main() {
  for (const acabado of ACABADOS) {
    const guardado = await db.acabado.upsert({
      where: { nombre: acabado.nombre },
      // No se pisa lo que el administrador haya cambiado: volver a sembrar
      // no debe revertir precios ni costes.
      update: { orden: acabado.orden },
      create: acabado,
    });

    await db.tramoPrecio.upsert({
      where: {
        acabadoId_desdeStickers: { acabadoId: guardado.id, desdeStickers: 1 },
      },
      update: {},
      create: {
        acabadoId: guardado.id,
        desdeStickers: 1,
        precioPorCopiaCents: PRECIO_INICIAL_CENTS,
      },
    });
  }

  // Una sola fila de ajustes generales del taller.
  await db.ajustes.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  const acabados = await db.acabado.count();
  const tramos = await db.tramoPrecio.count();
  console.log(`Acabados: ${acabados} · tramos de precio: ${tramos}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
