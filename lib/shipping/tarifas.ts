/**
 * Lo que cuesta mandar un pedido (FR-018).
 *
 * Función pura y en céntimos enteros, como todo lo que es dinero. Hay dos
 * formas de poner la tarifa: por peso, en tramos, que es como cobra Correos
 * (lo normal), o por hojas, con una tarifa plana hasta cierto número y un
 * suplemento por cada hoja de más.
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
  /** Tarifa por peso, "gramos:céntimos" separados por comas. Vacío: por hojas. */
  tramosPeso?: string;
  diasMin: number;
  diasMax: number;
};

/** Lo que hace falta saber del paquete para ponerle precio. */
export type Paquete = {
  /** Hojas impresas: para las tarifas por hojas. */
  hojas: number;
  /** Peso con el embalaje: para las tarifas por peso. */
  gramos: number;
};

export type TramoPeso = { hastaGramos: number; precioCents: number };

/** "100:653,500:848" → tramos ordenados de menos a más peso. */
export function leerTramosPeso(texto: string): TramoPeso[] {
  if (!texto.trim()) return [];
  return texto
    .split(",")
    .map((parte) => {
      const [gramos, cents] = parte.split(":").map((x) => Number(x.trim()));
      enteroPositivo(gramos, "hastaGramos");
      enteroNoNegativo(cents, "precioCents");
      return { hastaGramos: gramos, precioCents: cents };
    })
    .sort((a, b) => a.hastaGramos - b.hastaGramos);
}

/**
 * Si esta forma de envío lleva un paquete así. Una tarifa por peso no se
 * ofrece por encima de su último tramo: una carta de más de 2 kg ya no es
 * una carta.
 */
export function admitePaquete(
  metodo: Pick<MetodoDeEnvio, "tramosPeso">,
  paquete: Paquete,
): boolean {
  const tramos = leerTramosPeso(metodo.tramosPeso ?? "");
  return tramos.length === 0 || paquete.gramos <= tramos[tramos.length - 1].hastaGramos;
}

export function precioEnvioCents(metodo: MetodoDeEnvio, paquete: Paquete): number {
  const { hojas, gramos } = paquete;
  enteroPositivo(hojas, "hojas");

  const tramos = leerTramosPeso(metodo.tramosPeso ?? "");
  if (tramos.length > 0) {
    const tramo = tramos.find((t) => gramos <= t.hastaGramos);
    if (!tramo) throw new Error(`${metodo.nombre} no admite ${gramos} g`);
    return tramo.precioCents;
  }

  enteroNoNegativo(metodo.precioBaseCents, "precioBaseCents");
  enteroNoNegativo(metodo.precioPorPliegoExtraCents, "precioPorPliegoExtraCents");
  enteroPositivo(metodo.pliegosIncluidos, "pliegosIncluidos");

  const sobrantes = Math.max(0, hojas - metodo.pliegosIncluidos);
  return metodo.precioBaseCents + sobrantes * metodo.precioPorPliegoExtraCents;
}

/**
 * Peso aproximado del paquete, en gramos.
 *
 * Los stickers se entregan **siempre sueltos**: el sobrante de la hoja se
 * queda en el taller y lo que viaja es solo lo que ocupan los stickers.
 * Por eso el peso sale de su superficie, no de las hojas impresas.
 *
 * Es una estimación honesta, no una báscula: conviene contrastarla pesando
 * un envío real y ajustar estas dos constantes.
 */

/** Vinilo adhesivo con su papel de soporte, en gramos por metro cuadrado. */
export const GRAMOS_POR_M2 = 250;
/** Sobre acolchado o de kraft con un cartón para que no se doblen. */
export const PESO_EMBALAJE_G = 50;

export function pesoDelEnvioGramos(areaStickersMm2: number): number {
  if (!Number.isFinite(areaStickersMm2) || areaStickersMm2 < 0) {
    throw new Error(`areaStickersMm2 debe ser un número no negativo, recibido: ${areaStickersMm2}`);
  }
  return Math.ceil(PESO_EMBALAJE_G + (areaStickersMm2 / 1_000_000) * GRAMOS_POR_M2);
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
