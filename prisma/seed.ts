import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// Los cinco materiales del SDD (§6), con su precio por hoja A3, IVA incluido.
// Están aquí para que uno creado desde el panel salga completo, sin tocar
// código (FR-025). El precio se puede mover luego desde el panel.
const ACABADOS = [
  {
    nombre: "Vinilo blanco mate",
    antes: "Mate",
    orden: 1,
    muestra: "mate",
    descripcion: "Sin reflejos, tacto suave. Se lee bien de cerca.",
    precioHojaCents: 1800,
  },
  {
    nombre: "Vinilo blanco brillante",
    antes: "Brillante",
    orden: 2,
    muestra: "brillante",
    descripcion: "Color vivo y superficie satinada. El acabado de siempre.",
    precioHojaCents: 1800,
  },
  {
    nombre: "Vinilo transparente",
    orden: 3,
    muestra: "transparente",
    descripcion: "Se ve lo que hay debajo. Ideal para cristal y portátiles.",
    precioHojaCents: 2000,
  },
  {
    nombre: "Vinilo holográfico",
    antes: "Holograma",
    orden: 4,
    muestra: "holograma",
    descripcion: "Base iridiscente que cambia con la luz.",
    precioHojaCents: 2200,
  },
  {
    nombre: "Papel adhesivo",
    orden: 5,
    muestra: "papel",
    descripcion: "Mate y económico. Para etiquetas, cajas y sobres.",
    precioHojaCents: 1400,
  },
];

/**
 * Formas de envío de partida: Correos desde Barcelona (SDD §7).
 *
 * Son las tarifas de oficina de Correos 2026 para Península y Baleares, con
 * IVA. Hay dos tramos de peso: hasta 1 kg y de 1 a 5 kg. Las hojas van planas
 * en sobre rígido: 120 g de sobre y unos 29 g por hoja SRA3, así que hasta 30
 * hojas entran en el primer tramo. Con un contrato de empresa saldrán más
 * baratas; se cambian desde el panel.
 *
 * No hay envío gratis. A Canarias, Ceuta y Melilla todavía no se envía: van
 * con aduana y otro IVA.
 */
const HOJAS_HASTA_1_KG = 30;

const METODOS_DE_ENVIO = [
  {
    nombre: "Correos Paq Estándar",
    descripcion: "Plano, en sobre rígido. Entrega en tu dirección.",
    entrega: "domicilio",
    zonas: "peninsula",
    precioBaseCents: 1365,
    pliegosIncluidos: HOJAS_HASTA_1_KG,
    precioPasadoCorteCents: 1710,
    precioPorPliegoExtraCents: 0,
    diasMin: 2,
    diasMax: 3,
    orden: 1,
    transportista: "Correos",
  },
  {
    nombre: "Correos Paq Premium",
    descripcion: "Plano, en sobre rígido. Más rápido, a tu dirección.",
    entrega: "domicilio",
    zonas: "peninsula",
    precioBaseCents: 1535,
    pliegosIncluidos: HOJAS_HASTA_1_KG,
    precioPasadoCorteCents: 1890,
    precioPorPliegoExtraCents: 0,
    diasMin: 1,
    diasMax: 2,
    orden: 2,
    transportista: "Correos",
  },
  {
    nombre: "Correos Paq Estándar · Baleares",
    descripcion: "Plano, en sobre rígido. Entrega en tu dirección.",
    entrega: "domicilio",
    zonas: "baleares",
    precioBaseCents: 1540,
    pliegosIncluidos: HOJAS_HASTA_1_KG,
    precioPasadoCorteCents: 2180,
    precioPorPliegoExtraCents: 0,
    diasMin: 3,
    diasMax: 5,
    orden: 3,
    transportista: "Correos",
  },
  {
    nombre: "Correos Paq Premium · Baleares",
    descripcion: "Plano, en sobre rígido. Más rápido, a tu dirección.",
    entrega: "domicilio",
    zonas: "baleares",
    precioBaseCents: 1710,
    pliegosIncluidos: HOJAS_HASTA_1_KG,
    precioPasadoCorteCents: 2425,
    precioPorPliegoExtraCents: 0,
    diasMin: 2,
    diasMax: 3,
    orden: 4,
    transportista: "Correos",
  },
  {
    // Solo aparece cuando hay un punto de recogida encendido en el panel:
    // una recogida sin sitio al que ir es una vía muerta (FR-018a).
    nombre: "Recogida en mano en Barcelona",
    descripcion: "Sin envío: lo recoges tú cuando esté listo.",
    entrega: "recogida",
    zonas: "*",
    precioBaseCents: 0,
    pliegosIncluidos: 999,
    precioPorPliegoExtraCents: 0,
    diasMin: 1,
    diasMax: 2,
    orden: 5,
  },
];

/** Los de antes del SDD, que eran de ejemplo. Se apagan, no se borran. */
const METODOS_VIEJOS = [
  "Estándar · 48-72 h",
  "Urgente · 24 h",
  "Recogida en punto · 48-72 h",
  "Recoger en el taller",
];

async function main() {
  for (const { antes, ...acabado } of ACABADOS) {
    // Los tres materiales de antes del SDD pasan a llamarse como los nuevos.
    // Como el precio por hoja es una columna nueva, aquí se pone el del SDD.
    if (antes) {
      const viejo = await db.acabado.findUnique({ where: { nombre: antes } });
      const yaNuevo = await db.acabado.findUnique({ where: { nombre: acabado.nombre } });
      if (viejo && !yaNuevo) {
        await db.acabado.update({
          where: { id: viejo.id },
          data: {
            nombre: acabado.nombre,
            muestra: acabado.muestra,
            precioHojaCents: acabado.precioHojaCents,
          },
        });
      }
    }

    const guardado = await db.acabado.upsert({
      where: { nombre: acabado.nombre },
      // No se pisa lo que el administrador haya cambiado: volver a sembrar no
      // debe revertir precios, costes ni la descripción que haya reescrito.
      update: { orden: acabado.orden },
      create: acabado,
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

  await db.metodoEnvio.updateMany({
    where: { nombre: { in: METODOS_VIEJOS } },
    data: { activo: false },
  });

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
