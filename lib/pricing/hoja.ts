// Lo que cuesta y lo que vale una hoja SRA3 impresa y troquelada.
//
// Once partidas, cada una un número suelto que escribe el dueño — nada se
// deriva de otro dato (2026-09-22: el panel anterior pedía el precio de la
// máquina y su vida útil para calcular la amortización, los vatios y el
// precio del kWh para la energía... 949 líneas de formulario. Se cambia por
// esto: cada partida es la que es, y quien la escribe ya sabe cuánto vale.
//
//   Fijas por hoja — dan igual las piezas que lleve:
//     1. Material        vinilo o papel adhesivo SRA3
//     2. Tinta           tóner o tinta, a cobertura media
//     3. Laminado        si el material lo lleva
//     4. Mano de obra    cargar la máquina, vigilarla, empaquetar
//     5. Embalaje        bolsa, cartón y soporte
//     6. Energía         luz de la impresora y del plóter
//     7. Amortización    máquinas repartidas entre las hojas de su vida útil
//     8. Merma           hojas que se estropean: pruebas de color, fallos
//                        de registro, cortes mal dados
//     9. Gastos generales  alquiler, seguros... lo que no es de una hoja
//
//   Por pieza — suben con cuántos stickers lleve la hoja, no con su área:
//    10. Corte           el plóter recorre un contorno más por cada pieza
//    11. Retirar          despegar a mano el sobrante de cada pieza
//
// ## Cuatro van "por 100", no sueltas
//
// Energía, amortización, corte y retirado son fracciones de céntimo por
// unidad — la luz de una hoja es cuatro décimas de céntimo; cortar una
// pieza, más o menos igual. Pedirlas sueltas obligaría a escribir "0,004 €",
// que nadie teclea bien; redondearlas a "0 €" las borraría de la cuenta.
// Por eso se escriben **por 100** (100 hojas o 100 piezas): un número normal,
// que se traduce solo. No es una calculadora — sigue siendo un único dato
// que escribe el dueño, sin nada de qué derivarlo.
//
// ## Por qué las cuentas van en milésimas de céntimo
//
// Por el mismo motivo: si todo se llevara en céntimos enteros, esas cuatro
// partidas desaparecerían por el camino. Así que por dentro todo va en
// milésimas de céntimo, enteras, y solo se redondea **una vez**, al final.
// Lo que se cobra sigue siendo un número entero de céntimos.

/** 1 céntimo = 1000 milésimas. Toda la cuenta interna va en esta unidad. */
export const MILESIMAS_POR_CENTIMO = 1000;

/** Lo que consume una hoja de este material, en céntimos. */
export type Consumibles = {
  /** Vinilo o papel adhesivo SRA3. */
  materialCents: number;
  /** Tóner o tinta, a cobertura media. */
  tintaCents: number;
  /** Laminado mate o brillo. Cero si este material no lo lleva. */
  laminadoCents: number;
};

/** Lo que pone el taller. Es igual para todos los materiales. */
export type Taller = {
  /** Cargar la máquina, vigilarla y empaquetar. No depende de las piezas. */
  manoDeObraCents: number;
  /** Recorrer el contorno de cada pieza en el plóter, **cada 100 piezas**. */
  corteCentsPor100Piezas: number;
  /** Despegar a mano el sobrante de cada pieza, **cada 100 piezas**. */
  retirarCentsPor100Piezas: number;
  /** Bolsa, cartón y soporte de una hoja terminada. */
  embalajeCents: number;
  /** Luz de imprimir y cortar, **cada 100 hojas**. */
  energiaPor100HojasCents: number;
  /** Máquinas repartidas entre las hojas de su vida útil, **cada 100 hojas**. */
  amortizacionPor100HojasCents: number;
  /** Hojas que se estropean: pruebas de color, fallos de registro. */
  mermaCents: number;
  /** Alquiler, seguros... lo que no es de una hoja en concreto. */
  gastosGeneralesCents: number;
};

/** Cómo se pasa del coste al precio. */
export type Venta = {
  /** Por cuánto se multiplica el coste. 3000 = ×3,0. */
  multiplicadorPorMil: number;
  /** Suelo: lo que se cobra una hoja aunque salga casi vacía. */
  precioMinimoHojaCents: number;
};

/**
 * El coste de una hoja, partida a partida.
 *
 * Todas van en **milésimas de céntimo** y suman exactamente `totalMilesimas`.
 * Solo `totalCents` está redondeado, y se redondea una sola vez: así el dueño
 * puede comprobar la cuenta línea por línea sin que le falte un céntimo por
 * el camino.
 */
export type CosteHoja = {
  stickers: number;
  materialMilesimas: number;
  tintaMilesimas: number;
  laminadoMilesimas: number;
  manoDeObraMilesimas: number;
  /** Sube con las piezas. */
  corteMilesimas: number;
  /** Sube con las piezas. */
  retirarMilesimas: number;
  embalajeMilesimas: number;
  energiaMilesimas: number;
  amortizacionMilesimas: number;
  mermaMilesimas: number;
  gastosGeneralesMilesimas: number;
  totalMilesimas: number;
  totalCents: number;
};

export type PrecioHoja = {
  coste: CosteHoja;
  precioCents: number;
  /** El precio lo ha puesto el mínimo, no el multiplicador. */
  porElMinimo: boolean;
};

/** Lo que le cuesta al taller una hoja con esa cantidad de piezas. */
export function costeDeHoja(
  stickers: number,
  consumibles: Consumibles,
  taller: Taller,
): CosteHoja {
  enteroNoNegativo(stickers, "stickers");
  enteroNoNegativo(consumibles.materialCents, "materialCents");
  enteroNoNegativo(consumibles.tintaCents, "tintaCents");
  enteroNoNegativo(consumibles.laminadoCents, "laminadoCents");
  enteroNoNegativo(taller.manoDeObraCents, "manoDeObraCents");
  enteroNoNegativo(taller.corteCentsPor100Piezas, "corteCentsPor100Piezas");
  enteroNoNegativo(taller.retirarCentsPor100Piezas, "retirarCentsPor100Piezas");
  enteroNoNegativo(taller.embalajeCents, "embalajeCents");
  enteroNoNegativo(taller.energiaPor100HojasCents, "energiaPor100HojasCents");
  enteroNoNegativo(taller.amortizacionPor100HojasCents, "amortizacionPor100HojasCents");
  enteroNoNegativo(taller.mermaCents, "mermaCents");
  enteroNoNegativo(taller.gastosGeneralesCents, "gastosGeneralesCents");

  const materialMilesimas = consumibles.materialCents * MILESIMAS_POR_CENTIMO;
  const tintaMilesimas = consumibles.tintaCents * MILESIMAS_POR_CENTIMO;
  const laminadoMilesimas = consumibles.laminadoCents * MILESIMAS_POR_CENTIMO;
  const manoDeObraMilesimas = taller.manoDeObraCents * MILESIMAS_POR_CENTIMO;
  const embalajeMilesimas = taller.embalajeCents * MILESIMAS_POR_CENTIMO;
  const mermaMilesimas = taller.mermaCents * MILESIMAS_POR_CENTIMO;
  const gastosGeneralesMilesimas = taller.gastosGeneralesCents * MILESIMAS_POR_CENTIMO;

  // De "por 100" a "por unidad": ×1000 milésimas ÷ 100 = ×10.
  const energiaMilesimas = taller.energiaPor100HojasCents * 10;
  const amortizacionMilesimas = taller.amortizacionPor100HojasCents * 10;
  const corteMilesimas = taller.corteCentsPor100Piezas * 10 * stickers;
  const retirarMilesimas = taller.retirarCentsPor100Piezas * 10 * stickers;

  const totalMilesimas =
    materialMilesimas +
    tintaMilesimas +
    laminadoMilesimas +
    manoDeObraMilesimas +
    corteMilesimas +
    retirarMilesimas +
    embalajeMilesimas +
    energiaMilesimas +
    amortizacionMilesimas +
    mermaMilesimas +
    gastosGeneralesMilesimas;

  return {
    stickers,
    materialMilesimas,
    tintaMilesimas,
    laminadoMilesimas,
    manoDeObraMilesimas,
    corteMilesimas,
    retirarMilesimas,
    embalajeMilesimas,
    energiaMilesimas,
    amortizacionMilesimas,
    mermaMilesimas,
    gastosGeneralesMilesimas,
    totalMilesimas,
    totalCents: Math.round(totalMilesimas / MILESIMAS_POR_CENTIMO),
  };
}

/**
 * Lo que se le cobra al cliente por esa hoja, con IVA dentro.
 *
 * El mínimo de hoja no es un adorno: sin él, una hoja con una sola pegatina
 * se vendería por unos céntimos aunque haya consumido el material, la tinta y
 * el arranque de máquina enteros.
 */
export function precioDeHoja(
  stickers: number,
  consumibles: Consumibles,
  taller: Taller,
  venta: Venta,
): PrecioHoja {
  enteroPositivo(venta.multiplicadorPorMil, "multiplicadorPorMil");
  enteroNoNegativo(venta.precioMinimoHojaCents, "precioMinimoHojaCents");

  const coste = costeDeHoja(stickers, consumibles, taller);

  // Una hoja sin piezas no existe como producto: no se cobra.
  if (stickers === 0) return { coste, precioCents: 0, porElMinimo: false };

  const porMultiplicador = Math.round(
    (coste.totalMilesimas * venta.multiplicadorPorMil) / (1000 * MILESIMAS_POR_CENTIMO),
  );
  const porElMinimo = porMultiplicador < venta.precioMinimoHojaCents;

  return {
    coste,
    precioCents: porElMinimo ? venta.precioMinimoHojaCents : porMultiplicador,
    porElMinimo,
  };
}

// --- Calculadoras de referencia ---
//
// No las usa ningún panel: son para hacer la cuenta en un papel antes de
// escribir el número "por 100" que de verdad se guarda. Que exista un botón
// para esto era el problema; que exista la fórmula, no.

/**
 * Lo que aporta una máquina a cada hoja, en céntimos por 100 hojas.
 *
 * Una máquina de 1.500 € que aguanta 20.000 hojas pone 7,5 céntimos en cada
 * una. Por hoja eso no se puede escribir en céntimos enteros; por 100 hojas
 * son 7,50 €, que sí.
 */
export function amortizacionPor100Hojas(
  precioMaquinaCents: number,
  hojasVidaUtil: number,
): number {
  enteroNoNegativo(precioMaquinaCents, "precioMaquinaCents");
  enteroPositivo(hojasVidaUtil, "hojasVidaUtil");

  return Math.round((precioMaquinaCents * 100) / hojasVidaUtil);
}

/**
 * Lo que gasta de luz imprimir y cortar 100 hojas.
 *
 * Existe para poder responder con números a una pregunta que parece
 * importante y no lo es: la energía es **menos del 1 %** del coste de una
 * hoja. Con la impresora y el plóter sumando 0,5 kW durante cinco minutos por
 * hoja, y la luz a 0,15 €/kWh, son 0,6 céntimos por hoja.
 */
export function energiaPor100Hojas(
  potenciaTotalW: number,
  segundosPorHoja: number,
  precioKwhCents: number,
): number {
  noNegativo(potenciaTotalW, "potenciaTotalW");
  noNegativo(segundosPorHoja, "segundosPorHoja");
  noNegativo(precioKwhCents, "precioKwhCents");

  const kwhPorHoja = (potenciaTotalW * segundosPorHoja) / 3_600_000;
  return Math.round(kwhPorHoja * precioKwhCents * 100);
}

/** Pasa milésimas de céntimo a céntimos, para enseñarlas. */
export function aCentimos(milesimas: number): number {
  return Math.round(milesimas / MILESIMAS_POR_CENTIMO);
}

/** Lo que pesa una partida sobre el total, en tanto por ciento. */
export function pesoPorCiento(parteMilesimas: number, totalMilesimas: number): number {
  return totalMilesimas === 0 ? 0 : (parteMilesimas / totalMilesimas) * 100;
}

// --- Puente con la base de datos ---

export type MaterialGuardado = Consumibles & {
  multiplicadorPorMil: number;
  precioMinimoHojaCents: number;
};

export type AjustesGuardados = Taller | null;

export type ConfiguracionDePrecio = {
  consumibles: Consumibles;
  taller: Taller;
  venta: Venta;
};

/** Un taller sin configurar: todo a cero. */
const TALLER_VACIO: Taller = {
  manoDeObraCents: 0,
  corteCentsPor100Piezas: 0,
  retirarCentsPor100Piezas: 0,
  embalajeCents: 0,
  energiaPor100HojasCents: 0,
  amortizacionPor100HojasCents: 0,
  mermaCents: 0,
  gastosGeneralesCents: 0,
};

/**
 * Pasa de las filas de la base de datos a los tres grupos de la fórmula.
 *
 * Está en un solo sitio porque la misma conversión la necesitan el resumen del
 * pedido, el editor y el panel. Si cada uno la hiciera por su cuenta,
 * bastaría con que a uno se le olvidara un campo para que el cliente viera un
 * precio y se le cobrara otro.
 */
export function configuracionDePrecio(
  material: MaterialGuardado,
  ajustes: AjustesGuardados,
): ConfiguracionDePrecio {
  return {
    consumibles: {
      materialCents: material.materialCents,
      tintaCents: material.tintaCents,
      laminadoCents: material.laminadoCents,
    },
    taller: ajustes ?? TALLER_VACIO,
    venta: {
      multiplicadorPorMil: material.multiplicadorPorMil,
      precioMinimoHojaCents: material.precioMinimoHojaCents,
    },
  };
}

function noNegativo(valor: number, campo: string): void {
  if (!Number.isFinite(valor) || valor < 0) {
    throw new Error(`${campo} debe ser un número no negativo, recibido: ${valor}`);
  }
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
