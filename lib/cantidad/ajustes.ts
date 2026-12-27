import { db } from "@/lib/db";
import { tramosDeVolumen, type TramoVolumen } from "@/lib/pricing";

/**
 * Los ajustes del producto "stickers por cantidad" (17-12-2026).
 *
 * Viven en su propia tabla, `AjustesCantidad`, y se leen con red de
 * seguridad: mientras la tabla no exista en la base, se devuelven los
 * valores de aquí abajo y el producto sale apagado. Así el código se puede
 * publicar antes de tocar la base de producción, en vez de dejar la tienda
 * entera devolviendo un error por una columna que falta.
 *
 * Cuando la tabla esté creada en todos los entornos, el `catch` sobra.
 */

export type AjustesCantidad = {
  /** Lados que se ofrecen, en milímetros, de menor a mayor. */
  tamanosMm: number[];
  minimoHojas: number;
  tramos: TramoVolumen[];
};

/**
 * Lo que vale mientras nadie configure nada: cuatro tamaños y ningún
 * descuento.
 *
 * **Ya no hay interruptor** (Julio, 17-12-2026: «tiene que aparecer las dos
 * opciones»). Los dos productos son la portada, no una opción avanzada que
 * haya que acordarse de encender: el recorrido funciona con estos valores
 * desde el primer día, y la tabla solo sirve para afinarlos. Sin descuentos
 * porque la escalera es una decisión suya: hasta que la escriba, cada hoja
 * cuesta lo que cuesta hoy, que es lo que no sorprende a nadie.
 */
export const CANTIDAD_POR_DEFECTO: AjustesCantidad = {
  tamanosMm: [30, 50, 70, 100],
  minimoHojas: 1,
  tramos: [],
};

/** Lo que se propone en el panel al pulsar "poner los recomendados". */
export const DESCUENTOS_RECOMENDADOS = [
  { desdeHojas: 2, descuentoPorMil: 240 },
  { desdeHojas: 5, descuentoPorMil: 390 },
  { desdeHojas: 10, descuentoPorMil: 520 },
  { desdeHojas: 25, descuentoPorMil: 600 },
];

export const MAX_TAMANOS = 6;
export const TAMANO_MIN_MM = 20;
export const TAMANO_MAX_MM = 210;

export type FilaCantidad = {
  activa: boolean;
  tamanosMm: string;
  minimoHojas: number;
  volumenTramo1Desde: number;
  volumenTramo1PorMil: number;
  volumenTramo2Desde: number;
  volumenTramo2PorMil: number;
  volumenTramo3Desde: number;
  volumenTramo3PorMil: number;
  volumenTramo4Desde: number;
  volumenTramo4PorMil: number;
};

/** La fila tal y como está guardada, para la ventana del panel. */
export async function filaDeCantidad(): Promise<FilaCantidad | null> {
  try {
    return await db.ajustesCantidad.findUnique({ where: { id: 1 } });
  } catch (error) {
    // Solo se perdona que falte la tabla o una columna, que es el caso para
    // el que existe esta red. Una base caída o un pool agotado tienen que
    // llegar arriba: taparlos aquí significaba cobrar el pedido en silencio
    // sin los descuentos por volumen que el cliente estaba viendo.
    if (!esTablaQueFalta(error)) throw error;

    console.error("[cantidad] todavía no existe AjustesCantidad:", error);
    return null;
  }
}

/** P2021: la tabla no existe. P2022: la columna no existe. */
function esTablaQueFalta(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const codigo = (error as { code?: unknown }).code;
  if (codigo === "P2021" || codigo === "P2022") return true;

  // SQLite (las pruebas) y Postgres dicen lo mismo sin código de Prisma
  // cuando la consulta se manda en crudo.
  const mensaje = error instanceof Error ? error.message : "";
  return /no such table|does not exist|relation .* does not exist/i.test(mensaje);
}

/**
 * Si la tabla existe en esta base de datos. El panel lo pregunta para poder
 * avisar de que falta el SQL en vez de dejar el bloque mudo: que la fila no
 * esté todavía es normal, que la tabla no esté no lo es.
 */
export async function tablaDeCantidadLista(): Promise<boolean> {
  try {
    await db.ajustesCantidad.count();
    return true;
  } catch {
    return false;
  }
}

export async function ajustesDeCantidad(): Promise<AjustesCantidad> {
  const fila = await filaDeCantidad();
  if (!fila) return CANTIDAD_POR_DEFECTO;

  const tamanos = leerTamanos(fila.tamanosMm);

  return {
    tamanosMm: tamanos.length > 0 ? tamanos : CANTIDAD_POR_DEFECTO.tamanosMm,
    minimoHojas: Math.max(1, fila.minimoHojas),
    tramos: tramosDeVolumen(fila),
  };
}

/**
 * La escalera de volumen sola. La piden el editor y el resumen del pedido,
 * que cobran igual vengan de donde vengan las hojas: quien encarga veinte
 * hojas a medida merece el mismo trato que quien encarga veinte iguales.
 */
export async function escaleraDeVolumen(): Promise<TramoVolumen[]> {
  const fila = await filaDeCantidad();
  return fila ? tramosDeVolumen(fila) : [];
}

/** "30,50,70" → [30, 50, 70]; se tiran los valores imposibles y repetidos. */
export function leerTamanos(texto: string): number[] {
  const vistos = new Set<number>();
  for (const trozo of texto.split(",")) {
    const mm = Math.round(Number(trozo.trim().replace(",", ".")));
    if (!Number.isFinite(mm) || mm < TAMANO_MIN_MM || mm > TAMANO_MAX_MM) continue;
    vistos.add(mm);
  }
  return [...vistos].sort((a, b) => a - b).slice(0, MAX_TAMANOS);
}

export function escribirTamanos(mm: number[]): string {
  return [...new Set(mm)].sort((a, b) => a - b).join(",");
}
