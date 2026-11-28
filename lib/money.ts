// El dinero se guarda y se opera siempre en céntimos enteros. Solo se
// convierte a texto al mostrarlo.

export function formatearEuros(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    // En castellano Intl no pone el punto de los miles hasta las cinco
    // cifras: salía «2079,00 €». Con "always" sale «2.079,00 €».
    useGrouping: "always",
  }).format(cents / 100);
}

/** «1.234,50 €» escrito con dos o tres puntos y comas, a la española. */
const CON_MILES = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/;
/** «5», «5,20», «5.20»: una cifra suelta con dos decimales como mucho. */
const SENCILLO = /^\d+(?:[.,]\d{1,2})?$/;

/**
 * Lee un importe tal y como lo teclea el dueño y lo devuelve en céntimos.
 *
 * Devuelve `null` —no cero— cuando no se entiende, y esa diferencia es todo el
 * motivo de que esta función exista. En `ControlPasos` el importe se lee con un
 * `<input type="number">`, y Chrome en español devuelve cadena vacía cuando hay
 * una coma dentro: `Number("")` es **0**, no `NaN`, así que el guardia de ese
 * componente la deja pasar y el precio se pone a cero sin que nadie se entere.
 * Con `null` no hay forma de guardar por accidente un precio que nadie escribió.
 *
 * Se admite el punto como separador decimal además de la coma: quien teclea
 * rápido usa el punto del teclado numérico, y castigarle por eso no tiene
 * ningún sentido.
 */
export function parsearEurosACents(texto: string): number | null {
  // Fuera el símbolo y los espacios, incluido el espacio duro que mete Intl
  // entre la cifra y el €, que es lo que llega al copiar y pegar de la tienda.
  const limpio = texto.replace(/[\s €]/g, "");
  if (limpio === "") return null;

  let entero: string;
  let decimales: string;

  if (CON_MILES.test(limpio)) {
    const [izquierda, derecha = ""] = limpio.split(",");
    entero = izquierda.replace(/\./g, "");
    decimales = derecha;
  } else if (SENCILLO.test(limpio)) {
    const [izquierda, derecha = ""] = limpio.split(/[.,]/);
    entero = izquierda;
    decimales = derecha;
  } else {
    return null;
  }

  const cents = Number(entero) * 100 + Number(decimales.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export type DesgloseIva = { netoCents: number; ivaCents: number };

/**
 * Parte un precio con IVA incluido en lo que se queda el taller y lo que va a
 * Hacienda.
 *
 * El IVA se resta, no se suma: en España el precio que se le enseña al
 * consumidor es el final, así que lo que el dueño escribe ya lo lleva dentro.
 * El margen se calcula sobre el neto —si no, se estaría engañando en el 21 %—.
 *
 * `ivaPorMil` para no arrastrar decimales: 210 es el 21 %.
 *
 * El IVA sale de restar, no de multiplicar aparte: redondear las dos mitades
 * por separado dejaría sumas que no cuadran con el precio por un céntimo.
 */
export function desglosarIva(precioCents: number, ivaPorMil: number): DesgloseIva {
  if (!Number.isInteger(precioCents) || precioCents < 0) {
    throw new Error(`El importe debe ser un entero no negativo, recibido: ${precioCents}`);
  }
  if (!Number.isInteger(ivaPorMil) || ivaPorMil < 0) {
    throw new Error(`El IVA debe ser un entero no negativo, recibido: ${ivaPorMil}`);
  }

  const netoCents = Math.round((precioCents * 1000) / (1000 + ivaPorMil));
  return { netoCents, ivaCents: precioCents - netoCents };
}
