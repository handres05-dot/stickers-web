import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  empaquetar,
  empaquetarEnHojas,
  empaquetarMaxRects,
  llenadoDeHoja,
  AREA_UTIL,
  SEPARACION_MM,
  type Pieza,
} from "./index";

const opciones = {
  anchoHojaMm: AREA_UTIL.anchoMm,
  altoHojaMm: AREA_UTIL.altoMm,
  separacionMm: SEPARACION_MM,
};

// Las piezas van de 1 cm a un A4 de pie (lib/piezas/limites).
const piezaArb = fc.record({
  id: fc.string({ minLength: 1, maxLength: 6 }),
  anchoMm: fc.integer({ min: 10, max: 210 }),
  altoMm: fc.integer({ min: 10, max: 297 }),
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

  it("aprovecha la hoja: una pieza de 60 mm entra muchas veces en el area util", () => {
    const { colocadas } = empaquetar(
      [{ id: "a", anchoMm: 60, altoMm: 60, copias: 100 }],
      opciones,
    );
    // Área útil 277 × 376 con 5 mm entre piezas:
    // (277+5)/(60+5) = 4 columnas · (376+5)/65 = 5 filas
    expect(colocadas.length).toBe(20);
  });

  it("reparte en varias hojas lo que no cabe en una (FR-038)", () => {
    // 180 piezas de 40x11 llenan justo el area util; 200 necesitan otra hoja.
    const { hojas, sinColocar } = empaquetarEnHojas(
      [{ id: "a", anchoMm: 40, altoMm: 11, copias: 200 }],
      opciones,
    );
    expect(sinColocar).toEqual([]);
    expect(hojas.length).toBe(2);
    expect(hojas.flatMap((h) => h.colocadas).length).toBe(200);
  });

  it("coloca en hojas todas las copias pedidas, sin perder ninguna", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        const { hojas, sinColocar } = empaquetarEnHojas(piezas, opciones);
        expect(sinColocar).toEqual([]);
        for (const pieza of piezas) {
          const puestas = hojas
            .flatMap((h) => h.colocadas)
            .filter((c) => c.id === pieza.id).length;
          expect(puestas).toBe(pieza.copias);
        }
      }),
    );
  });

  it("cada hoja por separado sigue siendo válida", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        const { hojas } = empaquetarEnHojas(piezas, opciones);
        for (const hoja of hojas) {
          for (let i = 0; i < hoja.colocadas.length; i++) {
            const pieza = hoja.colocadas[i];
            expect(pieza.x).toBeGreaterThanOrEqual(0);
            expect(pieza.y).toBeGreaterThanOrEqual(0);
            expect(pieza.x + pieza.anchoMm).toBeLessThanOrEqual(opciones.anchoHojaMm);
            expect(pieza.y + pieza.altoMm).toBeLessThanOrEqual(opciones.altoHojaMm);
            for (let j = i + 1; j < hoja.colocadas.length; j++) {
              expect(separacionEntre(pieza, hoja.colocadas[j])).toBeGreaterThanOrEqual(
                SEPARACION_MM,
              );
            }
          }
        }
      }),
    );
  });

  it("no se queda en bucle si una pieza no cabe ni en una hoja vacía", () => {
    const { hojas, sinColocar } = empaquetarEnHojas(
      [{ id: "gigante", anchoMm: 400, altoMm: 500, copias: 3 }],
      opciones,
    );
    expect(hojas).toEqual([]);
    expect(sinColocar).toEqual([{ id: "gigante", copias: 3 }]);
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

describe("llenadoDeHoja", () => {
  const hoja = { anchoHojaMm: 97, altoHojaMm: 97, separacionMm: 3 };

  it("vale 0 con la hoja vacía", () => {
    expect(llenadoDeHoja([], hoja)).toBe(0);
  });

  it("cuenta la separación de corte como sitio ocupado", () => {
    // 100×100 con separación; una pieza de 47 ocupa 50×50 = un cuarto.
    expect(llenadoDeHoja([{ anchoMm: 47, altoMm: 47 }], hoja)).toBeCloseTo(0.25);
  });

  it("llega a 1 con lo que de verdad llena la hoja y no pasa de ahí", () => {
    const r = empaquetar([{ id: "a", anchoMm: 47, altoMm: 47, copias: 9 }], hoja);
    expect(r.colocadas).toHaveLength(4);
    expect(llenadoDeHoja(r.colocadas, hoja)).toBeCloseTo(1);
    expect(llenadoDeHoja([...r.colocadas, ...r.colocadas], hoja)).toBe(1);
  });
});

describe("acomodo en filas agrupadas", () => {
  // El caso de la captura de julio (29 nov 2026): muchas copias de una
  // figura pequeña y unas pocas de un diseño algo más bajo.
  const mezcla: Pieza[] = [
    { id: "figura", anchoMm: 38, altoMm: 40, copias: 40 },
    { id: "jugador", anchoMm: 38, altoMm: 34, copias: 6 },
  ];

  it("pone las copias de un diseño juntas, en filas desde arriba a la izquierda", () => {
    const { colocadas } = empaquetar(mezcla, opciones);
    const figuras = colocadas.filter((c) => c.id === "figura");
    // 6 por fila: (277 + 5) / (38 + 5) = 6,5
    expect(figuras.slice(0, 6).map((c) => c.x)).toEqual([0, 43, 86, 129, 172, 215]);
    expect(new Set(figuras.map((c) => c.y)).size).toBe(7);
    // Todas las figuras van antes que cualquier jugador, leyendo en orden.
    const ultimaFigura = Math.max(...figuras.map((c) => c.y));
    const jugadores = colocadas.filter((c) => c.id === "jugador");
    for (const j of jugadores) expect(j.y).toBeGreaterThanOrEqual(ultimaFigura);
  });

  it("aprovecha el sitio a la derecha de una pieza alta con piezas bajas", () => {
    const { colocadas, sinColocar } = empaquetar(
      [
        { id: "alta", anchoMm: 200, altoMm: 290, copias: 1 },
        { id: "mini", anchoMm: 20, altoMm: 20, copias: 30 },
      ],
      opciones,
    );
    expect(sinColocar).toEqual([]);
    // Las minis van a la derecha de la alta (x ≥ 205), no debajo.
    for (const c of colocadas.filter((c) => c.id === "mini")) {
      expect(c.x).toBeGreaterThanOrEqual(205);
      expect(c.y + c.altoMm).toBeLessThanOrEqual(290);
    }
  });

  it("nunca usa más hojas que MaxRects", () => {
    fc.assert(
      fc.property(piezasArb, (piezas) => {
        const hojas = empaquetarEnHojas(piezas, opciones).hojas.length;
        let pendientes = piezas;
        let hojasMaxRects = 0;
        while (pendientes.length > 0) {
          const r = empaquetarMaxRects(pendientes, opciones);
          hojasMaxRects++;
          const faltan = new Map(r.sinColocar.map((s) => [s.id, s.copias]));
          pendientes = pendientes
            .filter((p) => faltan.has(p.id))
            .map((p) => ({ ...p, copias: faltan.get(p.id)! }));
        }
        expect(hojas).toBeLessThanOrEqual(hojasMaxRects);
      }),
    );
  });
});
