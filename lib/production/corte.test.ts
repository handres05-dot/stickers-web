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
    exteriores: [cuadrado.map((p) => ({ x: p.x + (p.x > 50 ? 1.5 : -1.5), y: p.y + (p.y > 50 ? 1.5 : -1.5) }))],
    marcas: marcasDeRegistro(),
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

  it("lleva las cuatro marcas en su propia capa", () => {
    const capa = svg.slice(svg.indexOf('<g id="marcas"'), svg.indexOf('<g id="medio-corte"'));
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
