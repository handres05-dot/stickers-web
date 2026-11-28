import { describe, expect, it } from "vitest";
import { svgDeCorte } from "./corte";
import { areaDeStickers, esquinasReservadas, marcasDeRegistro, MARCA_INSERCION_MM, MARCA_LARGO_MM } from "./marcas";
import { HOJA_SRA3 } from "@/lib/packing";

const cuadrado = [
  { x: 30, y: 30 },
  { x: 70, y: 30 },
  { x: 70, y: 70 },
  { x: 30, y: 70 },
];

describe("svgDeCorte", () => {
  const svg = svgDeCorte({
    ...HOJA_SRA3,
    caminos: [cuadrado, [{ x: 1, y: 1 }]],
    exteriores: [cuadrado.map((p) => ({ x: p.x + (p.x > 50 ? 1.5 : -1.5), y: p.y + (p.y > 50 ? 1.5 : -1.5) }))],
    titulo: "EV8F-DKX9 · Brillante · hoja 1 <prueba>",
  });

  it("mide lo mismo que la hoja, en milímetros", () => {
    expect(svg).toContain('width="320mm" height="450mm" viewBox="0 0 320 450"');
  });

  it("dos cortes por sticker, cada uno en su capa y con su color", () => {
    const medio = svg.slice(svg.indexOf('<g id="medio-corte"'), svg.indexOf('<g id="perforado"'));
    const perforado = svg.slice(svg.indexOf('<g id="perforado"'));
    expect(medio).toContain('stroke="#ff00ff"');
    expect(medio.match(/<path /g)).toHaveLength(1);
    expect(perforado).toContain('stroke="#00b4ff"');
    expect(perforado).toContain('d="M28.5 28.5L71.5 28.5L71.5 71.5L28.5 71.5Z"');
  });

  it("un camino cerrado por corte, sin imágenes", () => {
    expect(svg.match(/<path /g)).toHaveLength(2);
    expect(svg).toContain('d="M30 30L70 30L70 70L30 70Z"');
    expect(svg).not.toContain("<image");
  });

  it("no lleva marcas: las pone Silhouette Studio, y si no las cortaría", () => {
    expect(svg).not.toContain("<rect");
    expect(svg).not.toContain('id="marcas"');
  });

  it("escapa el título", () => {
    expect(svg).toContain("&lt;prueba&gt;");
  });
});

const solapan = (a: { x: number; y: number; ancho: number; alto: number }, b: typeof a) =>
  a.x < b.x + b.ancho && a.x + a.ancho > b.x && a.y < b.y + b.alto && a.y + a.alto > b.y;

describe("marcas de registro de Silhouette", () => {
  const marcas = marcasDeRegistro();

  it("son una L en cada esquina: ocho brazos", () => {
    expect(marcas).toHaveLength(8);
  });

  it("miden lo que pone Studio: 20 mm de largo, 0,5 de grosor, a 15,88 del borde", () => {
    for (const m of marcas) {
      expect(Math.max(m.ancho, m.alto)).toBe(MARCA_LARGO_MM);
      expect(Math.min(m.ancho, m.alto)).toBe(0.5);
    }
    // El vértice de cada L, a 15,88 de los dos bordes que tiene más cerca.
    const xs = marcas.map((m) => [m.x, m.x + m.ancho]).flat();
    const ys = marcas.map((m) => [m.y, m.y + m.alto]).flat();
    expect(Math.min(...xs)).toBeCloseTo(MARCA_INSERCION_MM);
    expect(Math.min(...ys)).toBeCloseTo(MARCA_INSERCION_MM);
    expect(HOJA_SRA3.anchoMm - Math.max(...xs)).toBeCloseTo(MARCA_INSERCION_MM);
    expect(HOJA_SRA3.altoMm - Math.max(...ys)).toBeCloseTo(MARCA_INSERCION_MM);
  });

  it("caben dentro de las esquinas reservadas", () => {
    const esquinas = esquinasReservadas();
    for (const m of marcas) {
      expect(esquinas.some((e) => m.x >= e.x && m.y >= e.y && m.x + m.ancho <= e.x + e.ancho && m.y + m.alto <= e.y + e.alto)).toBe(true);
    }
  });

  it("el área de stickers no pisa ni las marcas ni las esquinas reservadas", () => {
    const area = areaDeStickers();
    for (const m of [...marcas, ...esquinasReservadas()]) expect(solapan(m, area)).toBe(false);
  });

  it("el área de stickers queda entre las marcas, que es lo que Studio deja cortar", () => {
    const area = areaDeStickers();
    expect(area.x).toBeGreaterThanOrEqual(MARCA_INSERCION_MM);
    expect(area.y).toBeGreaterThanOrEqual(MARCA_INSERCION_MM);
    expect(area.x + area.ancho).toBeLessThanOrEqual(HOJA_SRA3.anchoMm - MARCA_INSERCION_MM);
    expect(area.y + area.alto).toBeLessThanOrEqual(HOJA_SRA3.altoMm - MARCA_INSERCION_MM);
  });
});
