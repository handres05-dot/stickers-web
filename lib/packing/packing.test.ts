import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { empaquetar, HOJA_A3, SEPARACION_MM, type Pieza } from "./index";

const opciones = {
  anchoHojaMm: HOJA_A3.anchoMm,
  altoHojaMm: HOJA_A3.altoMm,
  separacionMm: SEPARACION_MM,
};

// FR-007: las piezas van de 20 a 60 mm de lado.
const piezaArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 6 }),
  anchoMm: fc.integer({ min: 20, max: 60 }),
  altoMm: fc.integer({ min: 20, max: 60 }),
  copias: fc.integer({ min: 1, max: 30 }),
});

const piezasArb = fc
  .array(piezaArb, { minLength: 1, maxLength: 6 })
  // ids únicos: dos diseños distintos nunca comparten id
  .map((piezas) => piezas.map((p, i): Pieza => ({ ...p, id: `${p.id}-${i}` })));

function seSolapan(a: { x: number; y: number; anchoMm: number; altoMm: number }, b: typeof a) {
  return (
    a.x < b.x + b.anchoMm &&
    b.x < a.x + a.anchoMm &&
    a.y < b.y + b.altoMm &&
    b.y < a.y + a.altoMm
  );
}

// Separación real entre dos rectángulos: el mayor hueco entre ellos en
// cualquiera de los dos ejes (si se solapan en ambos, es negativa).
function separacionEntre(
  a: { x: number; y: number; anchoMm: number; altoMm: number },
  b: typeof a,
) {
  const huecoX = Math.max(b.x - (a.x + a.anchoMm), a.x - (b.x + b.anchoMm));
  const huecoY = Math.max(b.y - (a.y + a.altoMm), a.y - (b.y + b.altoMm));
  return Math.max(huecoX, huecoY);
}

describe("empaquetar", () => {
  it("nunca solapa dos piezas", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        const { colocadas } = empaquetar(piezas, opciones);
        for (let i = 0; i < colocadas.length; i++) {
          for (let j = i + 1; j < colocadas.length; j++) {
            expect(seSolapan(colocadas[i], colocadas[j])).toBe(false);
          }
        }
      }),
    );
  });

  it("deja al menos la separación pedida entre piezas (FR-006)", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        const { colocadas } = empaquetar(piezas, opciones);
        for (let i = 0; i < colocadas.length; i++) {
          for (let j = i + 1; j < colocadas.length; j++) {
            expect(separacionEntre(colocadas[i], colocadas[j])).toBeGreaterThanOrEqual(
              SEPARACION_MM,
            );
          }
        }
      }),
    );
  });

  it("nunca coloca una pieza fuera de la hoja (FR-006, a sangre pero sin salirse)", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        const { colocadas } = empaquetar(piezas, opciones);
        for (const pieza of colocadas) {
          expect(pieza.x).toBeGreaterThanOrEqual(0);
          expect(pieza.y).toBeGreaterThanOrEqual(0);
          expect(pieza.x + pieza.anchoMm).toBeLessThanOrEqual(opciones.anchoHojaMm);
          expect(pieza.y + pieza.altoMm).toBeLessThanOrEqual(opciones.altoHojaMm);
        }
      }),
    );
  });

  it("nunca coloca más copias de las pedidas, y lo que no cabe queda reportado", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        const { colocadas, sinColocar } = empaquetar(piezas, opciones);
        for (const pieza of piezas) {
          const puestas = colocadas.filter((c) => c.id === pieza.id).length;
          const faltantes = sinColocar.find((s) => s.id === pieza.id)?.copias ?? 0;
          expect(puestas).toBeLessThanOrEqual(pieza.copias);
          expect(puestas + faltantes).toBe(pieza.copias);
        }
      }),
    );
  });

  it("es determinista: la misma entrada da exactamente el mismo acomodo", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        expect(empaquetar(piezas, opciones)).toEqual(empaquetar(piezas, opciones));
      }),
    );
  });

  it("aprovecha la hoja: una pieza de 60 mm entra muchas veces en un A3", () => {
    const { colocadas } = empaquetar(
      [{ id: "a", anchoMm: 60, altoMm: 60, copias: 100 }],
      opciones,
    );
    // (297+3)/(60+3) = 4 columnas · (420+3)/(60+3) = 6 filas
    expect(colocadas.length).toBe(24);
  });

  it("mezcla diseños distintos en la misma hoja (FR-006a)", () => {
    const { colocadas } = empaquetar(
      [
        { id: "grande", anchoMm: 60, altoMm: 60, copias: 4 },
        { id: "pequeno", anchoMm: 20, altoMm: 20, copias: 10 },
      ],
      opciones,
    );
    expect(colocadas.filter((c) => c.id === "grande").length).toBe(4);
    expect(colocadas.filter((c) => c.id === "pequeno").length).toBe(10);
  });
});
