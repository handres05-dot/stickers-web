import { describe, expect, it } from "vitest";
import { dxfDeCorte } from "./dxf";

const cuadrado = [
  { x: 240, y: 360 },
  { x: 280, y: 360 },
  { x: 280, y: 400 },
  { x: 240, y: 400 },
];

/** Los pares "código, valor" del DXF, para buscar en ellos sin depender de los saltos de línea. */
const pares = (dxf: string) => {
  const l = dxf.split("\r\n");
  const r: [string, string][] = [];
  for (let i = 0; i + 1 < l.length; i += 2) r.push([l[i], l[i + 1]]);
  return r;
};

describe("dxfDeCorte", () => {
  const dxf = dxfDeCorte({ anchoMm: 320, altoMm: 450, caminos: [cuadrado, [{ x: 1, y: 1 }]], capa: "medio-corte", color: 6 });

  it("es un DXF R12 que empieza y acaba como toca", () => {
    expect(dxf.startsWith("0\r\nSECTION\r\n2\r\nHEADER")).toBe(true);
    expect(dxf).toContain("AC1009");
    expect(dxf.endsWith("0\r\nEOF\r\n")).toBe(true);
  });

  it("una polilínea cerrada por camino, y se salta los que no son una forma", () => {
    const p = pares(dxf);
    expect(p.filter(([c, v]) => c === "0" && v === "POLYLINE")).toHaveLength(1);
    expect(p.filter(([c, v]) => c === "0" && v === "VERTEX")).toHaveLength(4);
  });

  it("mm tal cual, con la Y en negativo: así Studio lo pone en su sitio de la hoja", () => {
    // Medido en Studio: un DXF con X 240 e Y de 50 a 90 aparece en X 240, Y −90.
    const p = pares(dxf);
    const xs = p.filter(([c]) => c === "10").map(([, v]) => Number(v));
    const ys = p.filter(([c]) => c === "20").map(([, v]) => Number(v));
    expect(xs).toContain(240);
    expect(xs).toContain(280);
    expect(ys).toContain(-360);
    expect(ys).toContain(-400);
  });

  it("va en su capa y con su color", () => {
    expect(dxf).toContain("8\r\nmedio-corte\r\n62\r\n6");
  });
});
