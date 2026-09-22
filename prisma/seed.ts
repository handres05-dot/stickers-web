import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// S-04: los tres materiales de lanzamiento, con la descripción y la muestra
// que antes estaban fijas en app/acabados/page.tsx. Están aquí para que uno
// creado desde el panel salga completo, sin tocar código (FR-025).
const ACABADOS = [
  {
    nombre: "Brillante",
    orden: 1,
    muestra: "brillante",
    descripcion: "Color vivo y superficie satinada. El acabado de siempre.",
  },
  {
    nombre: "Mate",
    orden: 2,
    muestra: "mate",
    descripcion: "Sin reflejos, tacto suave. Se lee bien de cerca.",
  },
  {
    nombre: "Holograma",
    orden: 3,
    muestra: "holograma",
    descripcion: "Base iridiscente que cambia con la luz.",
  },
];

/**
 * Cómo se pasa del coste al precio, de partida.
 *
 * Son valores de arranque, no una recomendación: el dueño los mueve desde la
 * ventana de Precios en cuanto sepa lo que le cuesta una hoja. Lo que sí
 * importa es que exista el mínimo de hoja, porque es lo que impide vender una
 * hoja casi vacía por debajo del papel que ha consumido.
 */
const VENTA_INICIAL = {
  multiplicadorPorMil: 3000,
  precioMinimoHojaCents: 600,
} as const;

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
    entrega: "domicilio",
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
    entrega: "domicilio",
    precioBaseCents: 795,
    pliegosIncluidos: 10,
    precioPorPliegoExtraCents: 35,
    diasMin: 1,
    diasMax: 1,
    orden: 2,
  },
  {
    // Más barata que llevarlo a casa, y ese es el trato: el repartidor hace
    // una sola parada para muchos paquetes y el ahorro se le pasa al
    // cliente. No se ofrece mientras no haya ningún punto encendido en el
    // panel: una recogida sin sitio al que ir es una vía muerta (FR-018a).
    nombre: "Recogida en punto · 48-72 h",
    descripcion: "Plano, en sobre rígido. Lo recoges tú en el punto que elijas.",
    entrega: "recogida",
    precioBaseCents: 295,
    pliegosIncluidos: 10,
    precioPorPliegoExtraCents: 20,
    diasMin: 2,
    diasMax: 3,
    orden: 3,
  },
  {
    // Desactivada: solo tiene sentido si hay un sitio al que ir a buscarlo.
    nombre: "Recoger en el taller",
    descripcion: "Sin envío: lo recoges tú cuando esté listo.",
    entrega: "recogida",
    precioBaseCents: 0,
    pliegosIncluidos: 999,
    precioPorPliegoExtraCents: 0,
    diasMin: 1,
    diasMax: 2,
    orden: 4,
    activo: false,
  },
];

async function main() {
  for (const acabado of ACABADOS) {
    const guardado = await db.acabado.upsert({
      where: { nombre: acabado.nombre },
      // No se pisa lo que el administrador haya cambiado: volver a sembrar no
      // debe revertir precios, costes ni la descripción que haya reescrito.
      update: { orden: acabado.orden },
      create: { ...acabado, ...VENTA_INICIAL },
    });

    // La descripción y la muestra se rellenan solo si están en blanco. Hace
    // falta porque los materiales de antes de esta columna se quedaron sin
    // ellas, y una tarjeta de catálogo sin texto no se puede enseñar. Si el
    // dueño ha escrito algo, no se toca.
    if (guardado.descripcion === "") {
      await db.acabado.update({
        where: { id: guardado.id },
        data: { descripcion: acabado.descripcion, muestra: acabado.muestra },
      });
    }
  }

  // Una sola fila de ajustes generales del taller.
  await db.ajustes.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  // S-05: formas de envío de partida (FR-018). Los precios son valores de
  // arranque tomados de las tarifas de mercado para península; se ajustan
  // desde el panel cuando se tenga el contrato real con el transportista.
  for (const metodo of METODOS_DE_ENVIO) {
    const existe = await db.metodoEnvio.findFirst({ where: { nombre: metodo.nombre } });
    if (!existe) {
      await db.metodoEnvio.create({ data: metodo });
      continue;
    }

    // Los precios y el encendido no se pisan: son del dueño. La forma de
    // entrega sí, porque no es una preferencia sino lo que ese método es —
    // y las filas sembradas antes de que existiera la recogida se quedaron
    // todas en "domicilio".
    if (existe.entrega !== metodo.entrega) {
      await db.metodoEnvio.update({
        where: { id: existe.id },
        data: { entrega: metodo.entrega },
      });
    }
  }

  const envios = await db.metodoEnvio.count();
  console.log(`Formas de envío: ${envios}`);

  const acabados = await db.acabado.count();
  console.log(`Materiales: ${acabados}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
