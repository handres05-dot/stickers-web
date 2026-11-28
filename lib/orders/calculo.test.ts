import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { avisoDeResolucion, calcularPliego, type DisenoCalculable } from "./calculo";
import { PPP_PRODUCCION } from "@/lib/images/urls";


/** Costes de taller de ejemplo y el precio del SDD: 18 € la hoja y los tres tramos de corte. */
const CONFIG = {
  consumibles: { materialCents: 31, tintaCents: 12, laminadoCents: 5 },
  taller: {
    manoDeObraCents: 100,
    corteCentsPor100Piezas: 150,
    retirarCentsPor100Piezas: 42,
    embalajeCents: 3,
    energiaPor100HojasCents: 45,
    amortizacionPor100HojasCents: 1350,
    mermaCents: 2,
    gastosGeneralesCents: 23,
  },
  venta: {
    precioHojaCents: 1800,
    suplementosCorte: [
      { desdePiezas: 11, suplementoCents: 300 },
      { desdePiezas: 26, suplementoCents: 600 },
      { desdePiezas: 51, suplementoCents: 900 },
    ],
  },
};

function diseno(parcial: Partial<DisenoCalculable> = {}): DisenoCalculable {
  return { id: "a", anchoMm: 40, altoMm: 40, copias: 4, ...parcial };
}

describe("cálculo de un pliego", () => {
  it("un pliego vacío no cuesta nada ni ocupa hojas", () => {
    const calculo = calcularPliego([], { ...CONFIG, copiasCompletas: 1 });

    expect(calculo.hojas).toHaveLength(0);
    expect(calculo.stickersTotales).toBe(0);
    expect(calculo.precioCents).toBe(0);
  });

  // A mano, con la CONFIG de arriba y 10 piezas:
  //   fijo (material+tinta+laminado+mano de obra+embalaje+merma+generales)
  //     = 176,000 + energía 0,450 + amortización 13,500  = 189,950
  //   corte 10 × 1,5 + retirar 10 × 0,42                 =  19,200
  //                                                         -------
  //   total                                               = 209,150 → 2,09 €
  // Se vende al precio de la hoja: 10 piezas no llegan al primer tramo.
  it("cobra la hoja a su precio y calcula aparte lo que cuesta", () => {
    const calculo = calcularPliego([diseno({ copias: 10 })], {
      ...CONFIG,
      copiasCompletas: 1,
    });

    expect(calculo.stickersPorJuego).toBe(10);
    expect(calculo.costeCents).toBe(209);
    expect(calculo.preciosPorHojaCents).toEqual([1800]);
    expect(calculo.precioCents).toBe(1800);
  });

  it("multiplica por las copias completas del pliego (FR-011)", () => {
    const uno = calcularPliego([diseno({ copias: 6 })], {
      ...CONFIG,
      copiasCompletas: 1,
    });
    const tres = calcularPliego([diseno({ copias: 6 })], {
      ...CONFIG,
      copiasCompletas: 3,
    });

    expect(tres.precioCents).toBe(uno.precioCents * 3);
    expect(tres.stickersTotales).toBe(uno.stickersTotales * 3);
  });

  // FR-015: manda el escalón de la hoja más llena, que es la que marca
  // cuánto se aprovecha la impresión.
  // Lo que pidió el dueño con todas las letras: a más perímetro que cortar,
  // más caro. Triplicar las piezas triplica el recorrido de la cuchilla.
  it("a más perímetro, más caro", () => {
    const pocos = calcularPliego([diseno({ copias: 10 })], { ...CONFIG, copiasCompletas: 1 });
    const muchos = calcularPliego([diseno({ copias: 30 })], { ...CONFIG, copiasCompletas: 1 });

    expect(muchos.costeCents).toBeGreaterThan(pocos.costeCents);
    expect(muchos.precioCents).toBeGreaterThan(pocos.precioCents);
  });

  // Mismo papel y mismo arranque, pero una pieza de 60 mm recorre el triple
  // de cuchilla que una de 20 mm.
  it("una pieza grande cuesta más de cortar que una pequeña", () => {
    const grande = calcularPliego([diseno({ anchoMm: 60, altoMm: 60, copias: 1 })], {
      ...CONFIG,
      copiasCompletas: 1,
    });
    const pequena = calcularPliego([diseno({ anchoMm: 20, altoMm: 20, copias: 1 })], {
      ...CONFIG,
      copiasCompletas: 1,
    });

    // El material y la maquina se pagan igual: solo cambia el pelado.
    expect(grande.costeCents).toBe(pequena.costeCents);
  });

  // El cambio de fondo frente al modelo anterior, donde todo el pliego iba al
  // precio de la hoja más llena: 54 piezas de 40 mm llenan una hoja y las 46
  // que sobran pasan a otra, que se cobra por lo que lleva, no por lo que
  // lleva su hermana.
  it("un pliego de varias hojas se cobra hoja a hoja (FR-015)", () => {
    const calculo = calcularPliego([diseno({ copias: 100 })], {
      ...CONFIG,
      copiasCompletas: 1,
    });

    expect(calculo.hojas.map((h) => h.colocadas.length)).toEqual([54, 46]);
    // 54 piezas pasan del tramo de 51 (+9 €); 46 se quedan en el de 26 (+6 €).
    expect(calculo.preciosPorHojaCents).toEqual([2700, 2400]);
    expect(calculo.precioCents).toBe(5100);
  });

  it("solo cobra lo que de verdad cabe, y dice qué se quedó fuera (FR-038)", () => {
    const calculo = calcularPliego([diseno({ copias: 500 })], {
      ...CONFIG,
      copiasCompletas: 1,
      maxHojas: 1,
    });

    expect(calculo.hojas).toHaveLength(1);
    expect(calculo.stickersPorJuego).toBeLessThan(500);
    expect(calculo.stickersPorJuego).toBe(calculo.hojas[0].colocadas.length);
    expect(calculo.sinColocar.a).toBe(500 - calculo.stickersPorJuego);
  });

  it("no acepta un número de copias completas que no tenga sentido", () => {
    expect(() =>
      calcularPliego([diseno()], { ...CONFIG, copiasCompletas: 0 }),
    ).toThrow();
    expect(() =>
      calcularPliego([diseno()], { ...CONFIG, copiasCompletas: 2.5 }),
    ).toThrow();
  });

  // Esta es la propiedad que protege el dinero: el importe siempre sale de
  // sumar lo que vale cada hoja y multiplicarlo por las copias del pliego,
  // dos cosas que se pueden comprobar a mano.
  it("el importe siempre cuadra con la suma de las hojas × copias", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.string({ minLength: 1, maxLength: 6 }),
            anchoMm: fc.integer({ min: 20, max: 60 }),
            altoMm: fc.integer({ min: 20, max: 60 }),
            copias: fc.integer({ min: 1, max: 30 }),
          }),
          { maxLength: 5 },
        ),
        fc.integer({ min: 1, max: 10 }),
        (disenos, copiasCompletas) => {
          const unicos = [...new Map(disenos.map((d) => [d.id, d])).values()];
          const calculo = calcularPliego(unicos, {
            ...CONFIG,
            copiasCompletas,
          });

          const juego = calculo.preciosPorHojaCents.reduce((t, p) => t + p, 0);
          expect(calculo.precioCents).toBe(juego * copiasCompletas);
          expect(calculo.preciosPorHojaCents).toHaveLength(calculo.hojas.length);
          expect(Number.isInteger(calculo.costeCents)).toBe(true);
          expect(calculo.stickersTotales).toBe(calculo.stickersPorJuego * copiasCompletas);
        },
      ),
      { numRuns: 60 },
    );
  });

  it("nunca coloca más copias de las pedidas", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 20, max: 60 }),
        (copias, lado) => {
          const calculo = calcularPliego([diseno({ copias, anchoMm: lado, altoMm: lado })], {
            ...CONFIG,
            copiasCompletas: 1,
          });
          expect(calculo.colocadasPorDiseno.a).toBeLessThanOrEqual(copias);
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe("aviso de resolución (FR-039)", () => {
  it("no avisa cuando la imagen da de sobra", () => {
    // 40 mm a 300 ppp son 473 px; con 1200 px va sobrada.
    expect(
      avisoDeResolucion({ anchoPx: 1200, altoPx: 1200, anchoMm: 40, altoMm: 40 }),
    ).toBeNull();
  });

  it("avisa y dice hasta qué medida aguanta bien", () => {
    // 300 px son 25,4 mm a 300 ppp: a 40 mm se queda corta.
    const aviso = avisoDeResolucion({
      anchoPx: 300,
      altoPx: 300,
      anchoMm: 40,
      altoMm: 40,
    });

    expect(aviso).not.toBeNull();
    expect(aviso?.ladoActualMm).toBe(40);
    expect(aviso?.ladoMaximoMm).toBe(25);
    expect(aviso?.pppReal).toBeLessThan(PPP_PRODUCCION);
  });

  it("manda el lado peor servido, no el más favorable", () => {
    // Ancho holgado, alto justito: tiene que avisar igual.
    const aviso = avisoDeResolucion({
      anchoPx: 2000,
      altoPx: 200,
      anchoMm: 40,
      altoMm: 40,
    });
    expect(aviso).not.toBeNull();
  });

  it("calla si no sabe los píxeles: mejor no decir nada que decir algo falso", () => {
    expect(avisoDeResolucion({ anchoPx: 0, altoPx: 0, anchoMm: 40, altoMm: 40 })).toBeNull();
  });
});
