import { db } from "@/lib/db";
import { pesoDelEnvioGramos, precioEnvioCents } from "./tarifas";
import { zonaDeCodigoPostal, type ZonaDeEnvio } from "./espana";
import type { PeticionDeTarifa, TarifaOfrecida, Transportista } from "./transportista";

export * from "./espana";
export * from "./municipios";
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

    return metodos.map((metodo) => ({
      metodoId: metodo.id,
      nombre: metodo.nombre,
      descripcion: metodo.descripcion,
      precioCents: precioEnvioCents(metodo, peticion.hojas),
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
};

/**
 * Qué formas de envío puede elegir el cliente para este pedido.
 *
 * Sin código postal todavía no se puede decir el precio de verdad, pero sí
 * enseñar las opciones: así el cliente ve desde el principio qué hay y
 * cuánto cuesta aproximadamente, en vez de encontrarse el envío al final.
 */
export async function opcionesDeEnvio(
  hojas: number,
  codigoPostal?: string | null,
): Promise<OpcionesDeEnvio> {
  const zona = codigoPostal ? zonaDeCodigoPostal(codigoPostal) : null;
  const pesoGramos = pesoDelEnvioGramos(Math.max(1, hojas));

  const tarifas = await new TarifasConfiguradas().cotizar({
    hojas: Math.max(1, hojas),
    pesoGramos,
    codigoPostal: codigoPostal ?? "",
    zona: zona ?? "peninsula",
    pais: "ES",
  });

  return { zona, pesoGramos, tarifas };
}
