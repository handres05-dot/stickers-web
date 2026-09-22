/**
 * Convierte los precios congelados al modelo de precio por hoja.
 *
 *     npm run db:migrar-precios
 *
 * Se ejecuta una vez por base de datos, después de subir el esquema nuevo.
 * Se puede repetir sin miedo: solo toca los pliegos que aún no tienen el
 * importe puesto.
 *
 * Al terminar comprueba, pedido a pedido, que lo calculado vuelve a coincidir
 * con lo que de verdad se cobró. Si algún pedido no cuadra, lo dice y sale con
 * error: una migración de dinero que no se comprueba no sirve de nada.
 */

import { db } from "../lib/db";
import { resumenDePedidoId } from "../lib/orders";
import { migrarPrecioCongelado } from "../lib/orders/migracion";

async function main() {
  const { convertidos } = await migrarPrecioCongelado();
  console.log(`Pliegos convertidos: ${convertidos}`);

  const pagados = await db.pedido.findMany({
    where: { pagadoEn: { not: null }, cobradoCents: { not: null } },
    select: { id: true, codigo: true, cobradoCents: true },
  });

  const descuadres: string[] = [];
  for (const pedido of pagados) {
    const resumen = await resumenDePedidoId(pedido.id);
    const calculado = resumen?.totalConEnvioCents ?? null;
    if (calculado !== pedido.cobradoCents) {
      descuadres.push(`${pedido.codigo}: se cobró ${pedido.cobradoCents}, sale ${calculado}`);
    }
  }

  if (descuadres.length > 0) {
    console.error(`\nNO CUADRAN ${descuadres.length} de ${pagados.length} pedidos pagados:`);
    for (const linea of descuadres) console.error(`  ${linea}`);
    process.exit(1);
  }

  console.log(`Comprobados: ${pagados.length} pedidos pagados cuadran al céntimo.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
