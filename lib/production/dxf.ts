/**
 * El archivo de corte en DXF, para Silhouette Studio **Standard Edition**,
 * que es la gratuita y no abre SVG ni PDF (comprobado en el Studio del
 * taller el 2026-11-28: abre .studio, GSD, DXF e imágenes).
 *
 * Va un DXF por corte y por hoja, en vez de uno con dos colores: así no
 * dependemos de que Studio respete los colores del DXF. En Studio se abre
 * el medio corte, se le añade el perforado con Archivo › Combinar y a cada uno
 * se le da su cuchilla y su presión.
 *
 * DXF R12 en ASCII, el más sencillo y el que lee todo el mundo: solo
 * POLYLINE cerradas, en milímetros.
 *
 * **Coordenadas.** Comprobado en el Studio del taller (2026-11-28) con
 * Preferencias › Importar › DXF › Abrir: "Tal cual". Studio respeta la escala
 * (1 unidad = 1 mm), pone el origen del DXF en la esquina de arriba a la
 * izquierda de la página y cuenta la Y hacia arriba. Un punto que en la hoja
 * está a `y` mm del borde de arriba va en el DXF en `-y`. Así cada corte cae
 * justo encima de su sticker sin tener que moverlo a mano.
 *
 * Con la opción "Ajustar a página", que es la que trae Studio, el dibujo se
 * escala y deja de coincidir con la hoja impresa.
 *
 * Función pura: recibe milímetros y devuelve texto.
 */

import type { Punto } from "./corte";

export type CorteDxf = {
  anchoMm: number;
  altoMm: number;
  /** Caminos en mm desde arriba a la izquierda, como el SVG. */
  caminos: Punto[][];
  /** Nombre de la capa: "medio-corte" o "perforado". */
  capa: string;
  /** Color AutoCAD: 6 magenta, 4 cian. */
  color: number;
};

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

/** Cada par "código, valor" en dos líneas, como pide el formato. */
function pares(...valores: (string | number)[]): string[] {
  return valores.map((v) => String(v));
}

export function dxfDeCorte(corte: CorteDxf): string {
  const capa = corte.capa.replace(/[^A-Za-z0-9_-]/g, "_");
  const lineas: string[] = [
    ...pares(0, "SECTION", 2, "HEADER"),
    ...pares(9, "$ACADVER", 1, "AC1009"),
    // Milímetros. R12 no tiene $INSUNITS; $MEASUREMENT 1 es "métrico".
    ...pares(9, "$MEASUREMENT", 70, 1),
    ...pares(9, "$EXTMIN", 10, 0, 20, n(-corte.altoMm)),
    ...pares(9, "$EXTMAX", 10, n(corte.anchoMm), 20, 0),
    ...pares(0, "ENDSEC"),
    ...pares(0, "SECTION", 2, "TABLES"),
    ...pares(0, "TABLE", 2, "LAYER", 70, 1),
    ...pares(0, "LAYER", 2, capa, 70, 0, 62, corte.color, 6, "CONTINUOUS"),
    ...pares(0, "ENDTAB"),
    ...pares(0, "ENDSEC"),
    ...pares(0, "SECTION", 2, "ENTITIES"),
  ];

  for (const camino of corte.caminos) {
    if (camino.length < 3) continue;
    lineas.push(...pares(0, "POLYLINE", 8, capa, 62, corte.color, 66, 1, 70, 1));
    for (const p of camino) {
      lineas.push(...pares(0, "VERTEX", 8, capa, 10, n(p.x), 20, n(-p.y)));
    }
    lineas.push(...pares(0, "SEQEND", 8, capa));
  }

  lineas.push(...pares(0, "ENDSEC", 0, "EOF"));
  return lineas.join("\r\n") + "\r\n";
}
