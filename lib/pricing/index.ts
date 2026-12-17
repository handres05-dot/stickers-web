// Cálculo de precio (FR-015). Constitución, principio IV: esto solo corre en
// el servidor y nunca recibe un importe propuesto por el cliente — recibe
// cantidades, y calcula.
//
// El precio de cada hoja sale de lo que cuesta hacerla, concepto a concepto.
// La fórmula y de dónde sale cada número están en `./hoja`.
//
// Un pliego es un juego de hojas repetido: se suma lo que vale cada hoja por
// lo que de verdad lleva —dos hojas llenas y una a medias no son tres hojas
// llenas— y se multiplica por las copias del pliego.
//
// Todo en céntimos enteros de cara afuera.

export {
  MILESIMAS_POR_CENTIMO,
  aCentimos,
  amortizacionPor100Hojas,
  configuracionDePrecio,
  costeDeHoja,
  energiaPor100Hojas,
  pesoPorCiento,
  precioDeHoja,
  suplementoDeCorte,
  tramosDeCorte,
  TRAMOS_CORTE_INICIALES,
  type AjustesGuardados,
  type ConfiguracionDePrecio,
  type Consumibles,
  type CosteHoja,
  type MaterialGuardado,
  type PrecioHoja,
  type TramoCorte,
  type TramosGuardados,
  type Taller,
  type Venta,
} from "./hoja";

export {
  SIN_DESCUENTO,
  conDescuento,
  descuentoPorVolumen,
  tramosDeVolumen,
  type TramoVolumen,
  type TramosVolumenGuardados,
} from "./volumen";

import { SIN_DESCUENTO, conDescuento, descuentoPorVolumen, type TramoVolumen } from "./volumen";

export type LineaPliego = {
  /** Lo que vale cada hoja de un juego, ya resuelta cada una por su contenido. */
  preciosPorHojaCents: number[];
  /** Veces que se repite el juego de hojas entero (FR-011). */
  copiasCompletas: number;
  /** Escalera de volumen; sin ella, cada hoja vale lo que vale. */
  volumen?: TramoVolumen[];
};

export function precioPliegoCents(linea: LineaPliego): number {
  enteroPositivo(linea.copiasCompletas, "copiasCompletas");

  // El descuento mira las hojas del pliego entero, copias incluidas: lo que
  // abarata es el pedido grande, no el juego de hojas.
  const hojas = linea.preciosPorHojaCents.length * linea.copiasCompletas;
  const descuento = descuentoPorVolumen(hojas, linea.volumen ?? SIN_DESCUENTO);

  let juego = 0;
  for (const precio of linea.preciosPorHojaCents) {
    enteroNoNegativo(precio, "precioHojaCents");
    juego += conDescuento(precio, descuento);
  }

  return juego * linea.copiasCompletas;
}

export function precioPedidoCents(lineas: LineaPliego[]): number {
  return lineas.reduce((total, linea) => total + precioPliegoCents(linea), 0);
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
