import { db } from "@/lib/db";
import { admitePaquete, pesoDelEnvioGramos, precioEnvioCents } from "./tarifas";
import { zonaDeCodigoPostal, type ZonaDeEnvio } from "./espana";
import { formaDeEntrega, puntosDeRecogidaActivos, type PuntoDeRecogida } from "./recogida";
import type { PeticionDeTarifa, TarifaOfrecida, Transportista } from "./transportista";

export * from "./espana";
export * from "./municipios";
export * from "./recogida";
export * from "./tarifas";
export * from "./transportista";

/**
 * Las tarifas que el dueño ha configurado en el panel (FR-018).
 *
 * Es la primera implementación de `Transportista`, y la que funciona hoy:
 * no llama a nadie, lee la tabla de métodos de envío y aplica los dos
 * tramos. Cuando se conecte una API de verdad, convivirá con esta — tener
 * una tarifa propia de reserva evita que la tienda se quede sin poder
 * cobrar el envío si el servicio del transportista se cae.
 */
export class TarifasConfiguradas implements Transportista {
  readonly nombre = "Tarifas del taller";

  async cotizar(peticion: PeticionDeTarifa): Promise<TarifaOfrecida[]> {
    const metodos = await db.metodoEnvio.findMany({
      where: { activo: true },
      orderBy: [{ orden: "asc" }, { precioBaseCents: "asc" }],
    });

    // No se filtra por zona aquí: el formulario elige antes la forma de envío
    // que el código postal, así que filtra él, y el servidor lo vuelve a
    // comprobar al guardar (ver `llegaA`).
    const paquete = { hojas: peticion.hojas, gramos: peticion.pesoGramos };
    return metodos.filter((metodo) => admitePaquete(metodo, paquete)).map((metodo) => ({
      metodoId: metodo.id,
      nombre: metodo.nombre,
      descripcion: metodo.descripcion,
      entrega: formaDeEntrega(metodo.entrega),
      zonas: metodo.zonas,
      precioCents: precioEnvioCents(metodo, paquete),
      diasMin: metodo.diasMin,
      diasMax: metodo.diasMax,
      transportista: metodo.transportista ?? undefined,
    }));
  }
}

export type OpcionesDeEnvio = {
  zona: ZonaDeEnvio | null;
  pesoGramos: number;
  tarifas: TarifaOfrecida[];
  /** Los sitios a los que ir a buscarlo, si hay alguno (FR-018a). */
  puntos: PuntoDeRecogida[];
};

/**
 * Una forma de recogida sin ningún punto al que ir no es una forma de
 * envío: es una vía muerta. Se esconde en vez de enseñarla rota, y vuelve
 * sola en cuanto el dueño añade el primer punto en el panel.
 */
export function tarifasOfrecibles(
  tarifas: TarifaOfrecida[],
  puntos: PuntoDeRecogida[],
): TarifaOfrecida[] {
  if (puntos.length > 0) return tarifas;
  return tarifas.filter((tarifa) => tarifa.entrega !== "recogida");
}

/**
 * Qué formas de envío puede elegir el cliente para este pedido.
 *
 * Sin código postal todavía no se puede decir el precio de verdad, pero sí
 * enseñar las opciones: así el cliente ve desde el principio qué hay y
 * cuánto cuesta aproximadamente, en vez de encontrarse el envío al final.
 */
export async function opcionesDeEnvio(
  pedido: { hojas: number; areaStickersMm2: number },
  codigoPostal?: string | null,
): Promise<OpcionesDeEnvio> {
  const hojas = pedido.hojas;
  const zona = codigoPostal ? zonaDeCodigoPostal(codigoPostal) : null;
  const pesoGramos = pesoDelEnvioGramos(pedido.areaStickersMm2);

  const [tarifas, puntos] = await Promise.all([
    new TarifasConfiguradas().cotizar({
      hojas: Math.max(1, hojas),
      pesoGramos,
      codigoPostal: codigoPostal ?? "",
      zona: zona ?? "peninsula",
      pais: "ES",
    }),
    puntosDeRecogidaActivos(),
  ]);

  return { zona, pesoGramos, tarifas: tarifasOfrecibles(tarifas, puntos), puntos };
}
