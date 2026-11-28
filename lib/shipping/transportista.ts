import type { ZonaDeEnvio } from "./espana";
import type { FormaDeEntrega } from "./tarifas";

/**
 * El hueco por donde entrarán los transportistas de verdad.
 *
 * Hoy las tarifas son las que el dueño configura a mano en el panel, y de
 * eso se encarga `TarifasConfiguradas`. Cuando se conecte la API de
 * Correos, SEUR o de un comparador como Packlink, cada uno será otra
 * implementación de esta misma interfaz: el resto de la tienda —el paso 3,
 * el precio del pedido, el panel— no se entera del cambio.
 *
 * Por eso `cotizar` recibe ya todo lo que piden esas API (peso, destino y
 * zona) aunque las tarifas configuradas a mano solo usen una parte.
 */

export type PeticionDeTarifa = {
  /** Hojas físicas que van dentro del paquete. */
  hojas: number;
  pesoGramos: number;
  codigoPostal: string;
  zona: ZonaDeEnvio;
  pais: string;
};

export type TarifaOfrecida = {
  /** Identificador del método, para guardarlo con el pedido. */
  metodoId: string;
  nombre: string;
  descripcion: string;
  /** A domicilio, o a un punto de recogida al que va el cliente. */
  entrega: FormaDeEntrega;
  /** Zonas a las que llega, separadas por comas; "*" = todas. */
  zonas: string;
  precioCents: number;
  diasMin: number;
  diasMax: number;
  /** Qué transportista la ofrece; vacío mientras las pone el dueño. */
  transportista?: string;
};

export interface Transportista {
  readonly nombre: string;

  /** Qué formas de envío hay para este paquete, y a qué precio. */
  cotizar(peticion: PeticionDeTarifa): Promise<TarifaOfrecida[]>;
}

/**
 * Lo que vendrá después, cuando haya una API detrás. Se deja escrito aquí
 * para que se vea hacia dónde va esto y no haya que adivinarlo:
 *
 * - `crearEnvio(pedido, tarifa)` → número de seguimiento y etiqueta en PDF.
 * - `seguimiento(numero)` → estado del paquete, para el portal del cliente
 *   (FR-024).
 * - `cancelar(numero)` → para un pedido que se anula antes de salir.
 */
