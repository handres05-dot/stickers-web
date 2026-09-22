import { HOJA_SRA3 } from "@/lib/packing";

/**
 * Lo que cuesta mandar un pedido (FR-018).
 *
 * Función pura y en céntimos enteros, como todo lo que es dinero. El precio
 * va en dos tramos: tarifa plana hasta cierto número de hojas —que es lo
 * que cabe en un sobre rígido— y a partir de ahí un suplemento por cada
 * hoja de más, porque ya hay que meterlo en caja.
 *
 * Lo que se cuenta son **hojas físicas**, no pliegos distintos: un pliego
 * pedido tres veces son tres hojas dentro del sobre, y es el sobre el que
 * paga el transportista.
 */

/**
 * Cómo llega el pedido a manos del cliente.
 *
 * `domicilio`: el transportista lo lleva a su dirección.
 * `recogida`: lo deja en un locker o punto de la lista del taller y el
 * cliente va a buscarlo. Cambia dos cosas, no solo el precio: la dirección
 * que se guarda es la del punto, y al cliente no se le pide la suya.
 */
export type FormaDeEntrega = "domicilio" | "recogida";

/**
 * Lo que necesita `precioEnvioCents`, y nada más. La forma de entrega no
 * entra: una recogida cuesta menos porque el dueño le pone otra tarifa,
 * no porque el cálculo haga nada distinto.
 */
export type MetodoDeEnvio = {
  id: string;
  nombre: string;
  descripcion: string;
  /** Lo que se cobra mientras no se pase del corte. */
  precioBaseCents: number;
  /** Hojas que entran en la tarifa plana. */
  pliegosIncluidos: number;
  /** Suplemento por cada hoja por encima del corte. */
  precioPorPliegoExtraCents: number;
  diasMin: number;
  diasMax: number;
};

export function precioEnvioCents(metodo: MetodoDeEnvio, hojas: number): number {
  enteroPositivo(hojas, "hojas");
  enteroNoNegativo(metodo.precioBaseCents, "precioBaseCents");
  enteroNoNegativo(metodo.precioPorPliegoExtraCents, "precioPorPliegoExtraCents");
  enteroPositivo(metodo.pliegosIncluidos, "pliegosIncluidos");

  const sobrantes = Math.max(0, hojas - metodo.pliegosIncluidos);
  return metodo.precioBaseCents + sobrantes * metodo.precioPorPliegoExtraCents;
}

/**
 * Peso aproximado del paquete, en gramos.
 *
 * Hace falta para pedirle precio a un transportista cuando se conecte su
 * API: casi todos cobran por peso. Es una estimación honesta, no una
 * báscula — el valor exacto depende del material, y conviene contrastarlo
 * pesando un envío real.
 */

/** Vinilo adhesivo con su soporte, en gramos por metro cuadrado. */
const GRAMOS_POR_M2 = 200;
/** Sobre rígido con su refuerzo de cartón. */
const PESO_EMBALAJE_G = 120;

export function pesoDelEnvioGramos(hojas: number): number {
  enteroPositivo(hojas, "hojas");

  const m2PorHoja = (HOJA_SRA3.anchoMm / 1000) * (HOJA_SRA3.altoMm / 1000);
  return Math.ceil(PESO_EMBALAJE_G + hojas * m2PorHoja * GRAMOS_POR_M2);
}

function enteroNoNegativo(valor: number, campo: string): void {
  if (!Number.isInteger(valor) || valor < 0) {
    throw new Error(`${campo} debe ser un entero no negativo, recibido: ${valor}`);
  }
}

function enteroPositivo(valor: number, campo: string): void {
  if (!Number.isInteger(valor) || valor < 1) {
    throw new Error(`${campo} debe ser un entero mayor que cero, recibido: ${valor}`);
  }
}
