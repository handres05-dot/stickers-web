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

/**
 * Formas de envío de partida, para península.
 *
 * Las hojas van **planas, en sobre rígido**: el vinilo enrollado se queda
 * con curva y el laminado del holograma puede cuartearse al desenrollarlo.
 * Hasta diez hojas caben en un sobre y el paquete no llega ni a medio kilo,
 * así que entra en el tramo más barato de cualquier transportista; por
 * encima hay que pasar a caja, y de ahí el suplemento por hoja.
 */
const METODOS_DE_ENVIO = [
  {
    nombre: "Estándar · 48-72 h",
    descripcion: "Plano, en sobre rígido. Entrega en tu dirección.",
    precioBaseCents: 495,
    pliegosIncluidos: 10,
    precioPorPliegoExtraCents: 25,
    diasMin: 2,
    diasMax: 3,
    orden: 1,
  },
  {
    nombre: "Urgente · 24 h",
    descripcion: "Plano, en sobre rígido. Al día siguiente laborable.",
    precioBaseCents: 795,
    pliegosIncluidos: 10,
    precioPorPliegoExtraCents: 35,
    diasMin: 1,
    diasMax: 1,
    orden: 2,
  },
  {
    // Desactivada: solo tiene sentido si hay un sitio al que ir a buscarlo.
    nombre: "Recoger en el taller",
    descripcion: "Sin envío: lo recoges tú cuando esté listo.",
    precioBaseCents: 0,
    pliegosIncluidos: 999,
    precioPorPliegoExtraCents: 0,
    diasMin: 1,
    diasMax: 2,
    orden: 3,
    activo: false,
  },
];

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

  // S-05: formas de envío de partida (FR-018). Los precios son valores de
  // arranque tomados de las tarifas de mercado para península; se ajustan
  // desde el panel cuando se tenga el contrato real con el transportista.
  for (const metodo of METODOS_DE_ENVIO) {
    const existe = await db.metodoEnvio.findFirst({ where: { nombre: metodo.nombre } });
    if (!existe) await db.metodoEnvio.create({ data: metodo });
  }

  const envios = await db.metodoEnvio.count();
  console.log(`Formas de envío: ${envios}`);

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
