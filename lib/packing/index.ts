// Empaquetado de piezas en un pliego (FR-006, FR-006a, FR-009).
//
// Función pura: no conoce la base de datos, ni Cloudinary, ni React. Recibe
// piezas y devuelve posiciones. Por eso se puede probar exhaustivamente.
//
// Algoritmo: MaxRects con heurística "best short side fit". Mantiene una
// lista de rectángulos libres máximos y, para cada pieza, elige el hueco
// donde deja menos sobrante en su lado corto.

/** Hoja física que sale de la impresora. */
export const HOJA_SRA3 = { anchoMm: 320, altoMm: 450 } as const;

/**
 * Dónde puede ir cada sticker dentro de la hoja (SDD §5).
 *
 * El cliente llena como mucho un A3 (297 × 420 mm) menos el margen de
 * impresión, y ese A3 no va centrado en el SRA3: el lado corto de abajo
 * lleva un margen más ancho, que es donde van los datos del cliente y del
 * pedido. Las cuatro esquinas del SRA3, fuera del área, quedan para las
 * marcas de registro de la Cameo.
 *
 * Se mide desde los bordes del SRA3:
 *   - lados: (320 − 297) / 2 = 11,5 de SRA3 a A3 + 10 de margen de impresión
 *   - arriba y abajo: 37, para no pisar los cuadrados que Silhouette Studio
 *     reserva alrededor de sus marcas (de 0 a 36,88 mm desde cada borde,
 *     ver lib/production/marcas). Con 25 arriba, las esquinas del área se
 *     metían en esos cuadrados.
 *   - la línea de datos del pedido va abajo, entre las dos marcas de abajo.
 *
 * [PENDIENTE: confirmar con la primera prueba de corte.]
 */
export const MARGENES_MM = {
  izquierda: 21.5,
  derecha: 21.5,
  arriba: 37,
  abajo: 37,
} as const;

/** Lo que de verdad queda para stickers dentro de la hoja. */
export const AREA_UTIL = {
  anchoMm: HOJA_SRA3.anchoMm - MARGENES_MM.izquierda - MARGENES_MM.derecha,
  altoMm: HOJA_SRA3.altoMm - MARGENES_MM.arriba - MARGENES_MM.abajo,
} as const;

/**
 * Hueco entre stickers vecinos. Los stickers se entregan sueltos y llevan
 * dos cortes: el medio corte por la silueta y, 1,5 mm por fuera, el
 * perforado que atraviesa el papel de atrás (ver lib/production). Con 5 mm,
 * entre los perforados de dos vecinos quedan 2 mm y no se pisan.
 */
export const SEPARACION_MM = 5;

export type Pieza = {
  id: string;
  anchoMm: number;
  altoMm: number;
  copias: number;
};

export type Colocacion = {
  id: string;
  copia: number;
  x: number;
  y: number;
  anchoMm: number;
  altoMm: number;
};

export type SinColocar = { id: string; copias: number };

export type OpcionesEmpaquetado = {
  anchoHojaMm: number;
  altoHojaMm: number;
  separacionMm: number;
};

export type ResultadoEmpaquetado = {
  colocadas: Colocacion[];
  sinColocar: SinColocar[];
};

type Rect = { x: number; y: number; w: number; h: number };

export function empaquetar(
  piezas: Pieza[],
  opciones: OpcionesEmpaquetado,
): ResultadoEmpaquetado {
  const sep = opciones.separacionMm;

  // El truco de la separación: se infla cada pieza y la propia hoja en
  // `sep`. Así queda garantizado el hueco entre piezas vecinas, y al mismo
  // tiempo una pieza pegada al borde sigue cabiendo entera — su "inflado"
  // sobresale por fuera de la hoja real, que es justo lo que queremos al
  // imprimir a sangre (FR-006: sin margen respecto al borde).
  const hoja: Rect = {
    x: 0,
    y: 0,
    w: opciones.anchoHojaMm + sep,
    h: opciones.altoHojaMm + sep,
  };

  const unidades = piezas
    .flatMap((pieza) =>
      Array.from({ length: pieza.copias }, (_, copia) => ({ pieza, copia })),
    )
    // Las piezas grandes primero: colocar lo difícil cuando queda sitio.
    // El desempate por id y número de copia hace el resultado determinista.
    .sort((a, b) => {
      const areaA = a.pieza.anchoMm * a.pieza.altoMm;
      const areaB = b.pieza.anchoMm * b.pieza.altoMm;
      if (areaA !== areaB) return areaB - areaA;
      if (a.pieza.id !== b.pieza.id) return a.pieza.id < b.pieza.id ? -1 : 1;
      return a.copia - b.copia;
    });

  let libres: Rect[] = [hoja];
  const colocadas: Colocacion[] = [];
  const faltantes = new Map<string, number>();

  for (const { pieza, copia } of unidades) {
    const w = pieza.anchoMm + sep;
    const h = pieza.altoMm + sep;
    const hueco = mejorHueco(libres, w, h);

    if (!hueco) {
      faltantes.set(pieza.id, (faltantes.get(pieza.id) ?? 0) + 1);
      continue;
    }

    colocadas.push({
      id: pieza.id,
      copia,
      x: hueco.x,
      y: hueco.y,
      anchoMm: pieza.anchoMm,
      altoMm: pieza.altoMm,
    });

    const ocupado: Rect = { x: hueco.x, y: hueco.y, w, h };
    libres = podar(libres.flatMap((libre) => partir(libre, ocupado)));
  }

  return {
    colocadas,
    sinColocar: piezas
      .filter((pieza) => faltantes.has(pieza.id))
      .map((pieza) => ({ id: pieza.id, copias: faltantes.get(pieza.id)! })),
  };
}

export type Hoja = { colocadas: Colocacion[] };

export type ResultadoEnHojas = {
  hojas: Hoja[];
  /** Solo se llena si una pieza no cabe ni en una hoja vacía. */
  sinColocar: SinColocar[];
};

/**
 * Reparte las piezas en tantas hojas como hagan falta (FR-038).
 *
 * Se llena una hoja, lo que no entra pasa a la siguiente, y así hasta
 * colocarlo todo. Al cliente no se le dice "no cabe": se le dice cuántas
 * hojas lleva su pedido.
 */
export function empaquetarEnHojas(
  piezas: Pieza[],
  opciones: OpcionesEmpaquetado,
  maxHojas = 100,
): ResultadoEnHojas {
  const hojas: Hoja[] = [];
  let pendientes = piezas.filter((pieza) => pieza.copias > 0);

  while (pendientes.length > 0 && hojas.length < maxHojas) {
    const { colocadas, sinColocar } = empaquetar(pendientes, opciones);

    // Si en una hoja vacía no entra nada, ninguna hoja más lo arreglará:
    // la pieza es más grande que el pliego. Se para en vez de dar vueltas.
    if (colocadas.length === 0) {
      return { hojas, sinColocar };
    }

    hojas.push({ colocadas });

    const faltan = new Map(sinColocar.map((s) => [s.id, s.copias]));
    pendientes = pendientes
      .filter((pieza) => faltan.has(pieza.id))
      .map((pieza) => ({ ...pieza, copias: faltan.get(pieza.id)! }));
  }

  return {
    hojas,
    sinColocar: pendientes.map((pieza) => ({ id: pieza.id, copias: pieza.copias })),
  };
}

/** Hueco donde la pieza deja menos sobrante en su lado corto. */
function mejorHueco(libres: Rect[], w: number, h: number): Rect | null {
  let mejor: Rect | null = null;
  let mejorCorto = Infinity;
  let mejorLargo = Infinity;

  for (const libre of libres) {
    if (libre.w < w || libre.h < h) continue;

    const sobranteX = libre.w - w;
    const sobranteY = libre.h - h;
    const corto = Math.min(sobranteX, sobranteY);
    const largo = Math.max(sobranteX, sobranteY);

    const mejora =
      corto < mejorCorto ||
      (corto === mejorCorto && largo < mejorLargo) ||
      // Desempate posicional: arriba y a la izquierda, para que el
      // resultado no dependa del orden de la lista de huecos.
      (corto === mejorCorto &&
        largo === mejorLargo &&
        mejor !== null &&
        (libre.y < mejor.y || (libre.y === mejor.y && libre.x < mejor.x)));

    if (mejora) {
      mejor = libre;
      mejorCorto = corto;
      mejorLargo = largo;
    }
  }

  return mejor;
}

/** Recorta un rectángulo libre contra uno ocupado, dejando los trozos que sobreviven. */
function partir(libre: Rect, ocupado: Rect): Rect[] {
  const seCruzan =
    libre.x < ocupado.x + ocupado.w &&
    ocupado.x < libre.x + libre.w &&
    libre.y < ocupado.y + ocupado.h &&
    ocupado.y < libre.y + libre.h;

  if (!seCruzan) return [libre];

  const trozos: Rect[] = [];

  if (ocupado.y > libre.y) {
    trozos.push({ x: libre.x, y: libre.y, w: libre.w, h: ocupado.y - libre.y });
  }
  if (ocupado.y + ocupado.h < libre.y + libre.h) {
    const y = ocupado.y + ocupado.h;
    trozos.push({ x: libre.x, y, w: libre.w, h: libre.y + libre.h - y });
  }
  if (ocupado.x > libre.x) {
    trozos.push({ x: libre.x, y: libre.y, w: ocupado.x - libre.x, h: libre.h });
  }
  if (ocupado.x + ocupado.w < libre.x + libre.w) {
    const x = ocupado.x + ocupado.w;
    trozos.push({ x, y: libre.y, w: libre.x + libre.w - x, h: libre.h });
  }

  return trozos;
}

/** Quita los huecos que ya están contenidos dentro de otro hueco mayor. */
function podar(libres: Rect[]): Rect[] {
  return libres.filter(
    (candidato, i) =>
      candidato.w > 0 &&
      candidato.h > 0 &&
      !libres.some((otro, j) => i !== j && contiene(otro, candidato) &&
        // Si son idénticos, conservar solo el primero.
        !(contiene(candidato, otro) && j > i)),
  );
}

function contiene(exterior: Rect, interior: Rect): boolean {
  return (
    interior.x >= exterior.x &&
    interior.y >= exterior.y &&
    interior.x + interior.w <= exterior.x + exterior.w &&
    interior.y + interior.h <= exterior.y + exterior.h
  );
}

/**
 * Cuánto de la hoja está ocupado, de 0 a 1 (SDD §5: indicador de llenado).
 *
 * Cuenta cada pieza con su separación de corte, que también es sitio
 * gastado: con la hoja llena de verdad, el resultado se acerca a 1. Como
 * la hoja se cobra entera, esto le dice al cliente cuánto le queda por
 * aprovechar.
 */
export function llenadoDeHoja(
  colocadas: Pick<Colocacion, "anchoMm" | "altoMm">[],
  opciones: OpcionesEmpaquetado = {
    anchoHojaMm: AREA_UTIL.anchoMm,
    altoHojaMm: AREA_UTIL.altoMm,
    separacionMm: SEPARACION_MM,
  },
): number {
  const s = opciones.separacionMm;
  const total = (opciones.anchoHojaMm + s) * (opciones.altoHojaMm + s);
  if (total <= 0) return 0;
  let ocupado = 0;
  for (const p of colocadas) ocupado += (p.anchoMm + s) * (p.altoMm + s);
  return Math.min(1, ocupado / total);
}
