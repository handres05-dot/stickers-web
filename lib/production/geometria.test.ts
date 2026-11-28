import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  PUNTOS_POR_MM,
  lineaDeHoja,
  soloImprimible,
  mmAPuntos,
  posicionEnPagina,
} from "./geometria";
import { AREA_UTIL, HOJA_SRA3, MARGENES_MM } from "@/lib/packing";

describe("milímetros a puntos", () => {
  // Un PDF mide en puntos: 72 por pulgada, 25,4 mm la pulgada. Si esta
  // cuenta se tuerce, todo sale impreso a un tamaño que no es el pedido y
  // no hay forma de notarlo en pantalla.
  it("una pulgada son 72 puntos", () => {
    expect(mmAPuntos(25.4)).toBeCloseTo(72, 6);
  });

  it("la hoja SRA3 mide lo que tiene que medir", () => {
    expect(mmAPuntos(HOJA_SRA3.anchoMm)).toBeCloseTo(907.09, 1);
    expect(mmAPuntos(HOJA_SRA3.altoMm)).toBeCloseTo(1275.59, 1);
  });

  it("es proporcional y nunca negativa para medidas positivas", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1000, noNaN: true }), (mm) => {
        expect(mmAPuntos(mm)).toBeCloseTo(mm * PUNTOS_POR_MM, 6);
        expect(mmAPuntos(mm)).toBeGreaterThanOrEqual(0);
      }),
    );
  });
});

describe("posición de una pieza en la página", () => {
  const pagina = { anchoMm: HOJA_SRA3.anchoMm, altoMm: HOJA_SRA3.altoMm };
  const m = MARGENES_MM;

  /**
   * El empaquetado cuenta desde arriba a la izquierda, como una pantalla.
   * El PDF cuenta desde abajo a la izquierda, como un plano. Equivocarse
   * aquí imprime el pliego del revés, y en pantalla se ve perfecto.
   */
  it("da la vuelta al eje vertical", () => {
    const arriba = posicionEnPagina(
      { x: 0, y: 0, anchoMm: 40, altoMm: 40 },
      { margenes: m, pagina },
    );

    expect(arriba.xMm).toBe(m.izquierda);
    // Pegada al borde de arriba del área útil.
    expect(arriba.yMm).toBe(pagina.altoMm - m.arriba - 40);
  });

  it("la pieza de más abajo queda justo encima del margen ancho de abajo", () => {
    const abajo = posicionEnPagina(
      { x: 0, y: AREA_UTIL.altoMm - 40, anchoMm: 40, altoMm: 40 },
      { margenes: m, pagina },
    );

    expect(abajo.yMm).toBeCloseTo(m.abajo, 9);
  });

  it("el margen de abajo es de los más anchos: ahí van los datos (SDD §5)", () => {
    expect(m.abajo).toBeGreaterThanOrEqual(m.arriba);
    expect(m.abajo).toBeGreaterThan(m.izquierda);
  });

  it("el área útil cabe en un A3 con margen de impresión", () => {
    expect(AREA_UTIL.anchoMm).toBeLessThanOrEqual(297 - 20);
    expect(AREA_UTIL.altoMm).toBeLessThanOrEqual(420 - 20);
  });

  it("ninguna pieza del área útil se mete en los márgenes", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: Math.floor(AREA_UTIL.anchoMm) - 20 }),
        fc.integer({ min: 0, max: Math.floor(AREA_UTIL.altoMm) - 20 }),
        fc.integer({ min: 20, max: 60 }),
        (x, y, lado) => {
          fc.pre(x + lado <= AREA_UTIL.anchoMm && y + lado <= AREA_UTIL.altoMm);

          const p = posicionEnPagina(
            { x, y, anchoMm: lado, altoMm: lado },
            { margenes: m, pagina },
          );

          expect(p.xMm).toBeGreaterThanOrEqual(m.izquierda);
          expect(p.yMm).toBeGreaterThanOrEqual(m.abajo - 1e-9);
          expect(p.xMm + lado).toBeLessThanOrEqual(pagina.anchoMm - m.derecha + 1e-9);
          expect(p.yMm + lado).toBeLessThanOrEqual(pagina.altoMm - m.arriba + 1e-9);
        },
      ),
    );
  });
});

describe("la línea impresa en cada hoja (FR-042)", () => {
  const datos = {
    codigo: "EV8F-DKX9",
    nombre: "Marta Ruiz",
    email: "marta.ruiz@ejemplo.es",
    fechaPedido: new Date("2026-09-13T10:00:00"),
    hoja: 1,
    deHojas: 2,
    copia: 2,
    deCopias: 3,
    acabado: "Brillante",
    stickers: 20,
  };

  it("lleva todo lo que hace falta, en un solo renglón", () => {
    const linea = lineaDeHoja(datos);

    expect(linea).toContain("EV8F-DKX9");
    expect(linea).toContain("Hoja 1/2");
    expect(linea).toContain("Copia 2/3");
    expect(linea).toContain("Brillante");
    expect(linea).toContain("20 stickers");
    expect(linea).toContain("Marta Ruiz");
    expect(linea).toContain("marta.ruiz@ejemplo.es");
    expect(linea).toContain("13/09/2026");
    expect(linea).not.toContain(String.fromCharCode(10));
  });

  // El margen es sitio reservado para el plóter. Cuanto menos texto, mejor:
  // lo que no aporta, fuera.
  it("se calla lo que no aporta", () => {
    const sencilla = lineaDeHoja({ ...datos, hoja: 1, deHojas: 1, copia: 1, deCopias: 1 });

    expect(sencilla).not.toContain("Hoja");
    expect(sencilla).not.toContain("Copia");
    expect(sencilla).toContain("EV8F-DKX9");
  });

  it("avisa de la nota del cliente, y pronto en la línea (FR-044)", () => {
    const conNota = lineaDeHoja({ ...datos, tieneNota: true });

    expect(conNota).toContain("LLEVA NOTA");
    expect(conNota.indexOf("LLEVA NOTA")).toBeLessThan(conNota.indexOf("Brillante"));
    expect(lineaDeHoja(datos)).not.toContain("NOTA");
  });

  it("aguanta que no haya nombre ni correo todavía", () => {
    const linea = lineaDeHoja({ ...datos, nombre: null, email: null });

    expect(linea).toContain("EV8F-DKX9");
    expect(linea).toContain("13/09/2026");
    expect(linea).not.toContain("null");
    expect(linea).not.toContain("undefined");
  });
});

describe("texto que la tipografía del PDF sabe dibujar", () => {
  // Un nombre con un emoji hacía reventar la generación entera del
  // archivo. Vale más un nombre recortado que un pedido que no se imprime.
  it("quita lo que no se puede dibujar y deja el resto", () => {
    expect(soloImprimible("Marta 🎉 Ruiz")).toBe("Marta Ruiz");
    expect(soloImprimible("Ана Петрова")).toBe("");
  });

  it("respeta tildes, eñes y el punto separador", () => {
    expect(soloImprimible("Iñaki Muñoz Pérez")).toBe("Iñaki Muñoz Pérez");
    expect(soloImprimible("a · b")).toBe("a · b");
  });

  it("quita saltos de línea y espacios de sobra", () => {
    const conSaltos = "  hola" + String.fromCharCode(10, 10) + "que tal  ";
    expect(soloImprimible(conSaltos)).toBe("hola que tal");
  });

});
