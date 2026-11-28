import { describe, expect, it } from "vitest";
import { svgDeCorte } from "./corte";
import { areaDeStickers, marcasDeRegistro, MARCA_MM } from "./marcas";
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
    marcas: marcasDeRegistro(),
    titulo: "EV8F-DKX9 · Brillante · hoja 1 <prueba>",
  });

  it("mide lo mismo que la hoja, en milímetros", () => {
    expect(svg).toContain('width="320mm" height="450mm" viewBox="0 0 320 450"');
  });

  it("un camino cerrado por sticker, sin imágenes", () => {
    expect(svg.match(/<path /g)).toHaveLength(1);
    expect(svg).toContain('d="M30 30L70 30L70 70L30 70Z"');
    expect(svg).not.toContain("<image");
  });

  it("lleva las cuatro marcas en su propia capa", () => {
    const capa = svg.slice(svg.indexOf('<g id="marcas"'), svg.indexOf('<g id="corte"'));
    expect(capa.match(/<rect /g)).toHaveLength(4);
  });

  it("escapa el título", () => {
    expect(svg).toContain("&lt;prueba&gt;");
  });
});

describe("marcas de registro", () => {
  it("quedan fuera del área de stickers y dentro de la hoja", () => {
    const area = areaDeStickers();
    for (const m of marcasDeRegistro()) {
      const solapa =
        m.x < area.x + area.ancho && m.x + m.ancho > area.x && m.y < area.y + area.alto && m.y + m.alto > area.y;
      expect(solapa).toBe(false);
      expect(m.x).toBeGreaterThanOrEqual(0);
      expect(m.y).toBeGreaterThanOrEqual(0);
      expect(m.x + MARCA_MM).toBeLessThanOrEqual(HOJA_SRA3.anchoMm);
      expect(m.y + MARCA_MM).toBeLessThanOrEqual(HOJA_SRA3.altoMm);
    }
  });
});
