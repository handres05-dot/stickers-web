/**
 * El archivo de corte para la Cameo (SDD §5): un SVG por hoja, a tamaño
 * real en milímetros, **sin imágenes**. Lleva un camino cerrado por
 * sticker y, en su propia capa, las marcas de registro, que son las mismas
 * del archivo imprimible.
 *
 * Silhouette Studio abre el SVG a su tamaño; las marcas sirven para
 * comprobar que coincide con la hoja impresa. Lo que se corta es la capa
 * "corte".
 *
 * Función pura: recibe milímetros y devuelve texto.
 */

import type { Rectangulo } from "./marcas";

export type Punto = { x: number; y: number };

export type HojaDeCorte = {
  anchoMm: number;
  altoMm: number;
  /** Cada camino, en mm desde arriba a la izquierda de la hoja. */
  caminos: Punto[][];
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

export function svgDeCorte(hoja: HojaDeCorte): string {
  const caminos = hoja.caminos
    .filter((c) => c.length >= 3)
    .map((c) => {
      const d = `M${n(c[0].x)} ${n(c[0].y)}` + c.slice(1).map((p) => `L${n(p.x)} ${n(p.y)}`).join("") + "Z";
      return `    <path d="${d}"/>`;
    })
    .join("\n");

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
    `  <g id="corte" fill="none" stroke="#ff00ff" stroke-width="0.1" stroke-linejoin="round">`,
    caminos,
    `  </g>`,
    `</svg>`,
    ``,
  ].join("\n");
}
