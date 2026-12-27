/**
 * El hueco por donde entra el cobro (HU-7, ADR-005).
 *
 * Igual que con los transportistas: el resto de la tienda habla con esta
 * interfaz y no sabe quién cobra por detrás. Hoy hay dos implementaciones,
 * Stripe y una simulación que solo existe en desarrollo.
 *
 * Lo que **nunca** pasa por aquí son los datos de la tarjeta. El cliente
 * los escribe en la página del proveedor, no en la nuestra: por eso este
 * interfaz devuelve una URL a la que mandarlo, y no recibe ningún número
 * (constitución, principio V).
 */

export type PeticionDeCobro = {
  /** Código del pedido: viaja con el pago y vuelve en el webhook. */
  codigo: string;
  /** Lo que hay que cobrar, en céntimos. Lo calcula el servidor. */
  importeCents: number;
  /** Para el recibo del proveedor. */
  email: string;
  /** Una línea por concepto, para que el cliente reconozca lo que paga. */
  conceptos: { descripcion: string; importeCents: number }[];
  /** A dónde vuelve el navegador, haya ido bien o mal. */
  urlVuelta: string;
  urlCancelacion: string;
};

export type CobroIniciado = {
  /** Identificador de la sesión de pago en el proveedor. */
  referencia: string;
  /** A dónde mandar al cliente para que pague. */
  url: string;
};

export type PagoConfirmado = {
  referencia: string;
  codigo: string;
  importeCents: number;
};

export type PeticionDeReembolso = {
  /** La referencia que dio el proveedor al cobrar (Pedido.referenciaPago). */
  referenciaPago: string;
  importeCents: number;
  /** Si la llamada se repite, el proveedor no devuelve dos veces. */
  idempotencia: string;
};

export type ReembolsoHecho = {
  /** Identificador del reembolso en el proveedor. */
  referencia: string;
};

export interface PasarelaDePago {
  readonly nombre: string;
  /** true cuando está configurada y se puede cobrar de verdad. */
  readonly esReal: boolean;

  /** Abre una sesión de pago y dice a dónde mandar al cliente. */
  iniciar(peticion: PeticionDeCobro): Promise<CobroIniciado>;

  /**
   * Comprueba que un aviso recibido viene de verdad del proveedor y
   * devuelve el pago que confirma, o null si el aviso no interesa.
   *
   * Es el único camino por el que un pedido puede pasar a pagado: la
   * vuelta del navegador se puede falsificar, la firma no.
   */
  verificarAviso(cuerpo: string, firma: string | null): Promise<PagoConfirmado | null>;

  /**
   * Cierra una sesión de pago abierta que nadie llegó a pagar, si el
   * proveedor sabe hacerlo.
   *
   * Sirve para que un pedido no tenga dos sesiones vivas con importes
   * distintos cuando el cliente vuelve atrás y lo cambia. Es opcional: la
   * simulación de desarrollo no tiene nada que cerrar.
   */
  cancelar?(referencia: string): Promise<void>;

  /**
   * Devuelve dinero de un pago ya cobrado, todo o una parte. El dinero
   * vuelve a la tarjeta con la que se pagó: aquí no entra ningún dato de
   * ella. Lanza si el proveedor lo rechaza.
   */
  reembolsar(peticion: PeticionDeReembolso): Promise<ReembolsoHecho>;
}
