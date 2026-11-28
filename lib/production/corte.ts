/**
 * El archivo de corte para la Cameo (SDD §5): un SVG por hoja, a tamaño
 * real en milímetros, **sin imágenes**. Las marcas de registro van en su
 * propia capa y son las mismas del archivo imprimible.
 *
 * Los stickers se entregan sueltos, así que cada uno lleva **dos cortes**,
 * cada uno en su capa y con su color, para darle a cada color su cuchilla y
 * su presión en Silhouette Studio ("cortar por color de línea"):
 *
 *   - "medio-corte", magenta: por la silueta, solo el vinilo. Continuo.
 *   - "perforado", cian: un poco por fuera, atraviesa también el papel de
 *     atrás. Perforado, para que la hoja no se deshaga mientras corta.
 *
 * Va primero el medio corte: con la hoja todavía entera sale más preciso.
 *
 * Función pura: recibe milímetros y devuelve texto.
 */

import type { Rectangulo } from "./marcas";

export type Punto = { x: number; y: number };

export type HojaDeCorte = {
  anchoMm: number;
  altoMm: number;
  /** Medio corte de cada sticker, en mm desde arriba a la izquierda. */
  caminos: Punto[][];
  /** Corte perforado de cada sticker, mismas unidades. */
  exteriores?: Punto[][];
  marcas: Rectangulo[];
  /** Texto para identificar la hoja al abrir el archivo (no se corta). */
  titulo: string;
};

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

function escaparXml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function caminosSvg(lista: Punto[][]): string {
  return lista
    .filter((c) => c.length >= 3)
    .map((c) => {
      const d = `M${n(c[0].x)} ${n(c[0].y)}` + c.slice(1).map((p) => `L${n(p.x)} ${n(p.y)}`).join("") + "Z";
      return `    <path d="${d}"/>`;
    })
    .join("\n");
}

export function svgDeCorte(hoja: HojaDeCorte): string {
  const caminos = caminosSvg(hoja.caminos);
  const exteriores = caminosSvg(hoja.exteriores ?? []);

  const marcas = hoja.marcas
    .map((m) => `    <rect x="${n(m.x)}" y="${n(m.y)}" width="${n(m.ancho)}" height="${n(m.alto)}"/>`)
    .join("\n");

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(hoja.anchoMm)}mm" height="${n(hoja.altoMm)}mm" viewBox="0 0 ${n(hoja.anchoMm)} ${n(hoja.altoMm)}">`,
    `  <title>${escaparXml(hoja.titulo)}</title>`,
    `  <g id="marcas" fill="#000" stroke="none">`,
    marcas,
    `  </g>`,
    `  <g id="medio-corte" fill="none" stroke="#ff00ff" stroke-width="0.1" stroke-linejoin="round">`,
    caminos,
    `  </g>`,
    `  <g id="perforado" fill="none" stroke="#00b4ff" stroke-width="0.1" stroke-linejoin="round">`,
    exteriores,
    `  </g>`,
    `</svg>`,
    ``,
  ].join("\n");
}
