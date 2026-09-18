import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  PUNTOS_POR_MM,
  lineaDeHoja,
  soloImprimible,
  mmAPuntos,
  posicionEnPagina,
} from "./geometria";
import { HOJA_SRA3, MARGEN_REGISTRO_MM } from "@/lib/packing";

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
  const margen = MARGEN_REGISTRO_MM;

  /**
   * El empaquetado cuenta desde arriba a la izquierda, como una pantalla.
   * El PDF cuenta desde abajo a la izquierda, como un plano. Equivocarse
   * aquí imprime el pliego del revés, y en pantalla se ve perfecto.
   */
  it("da la vuelta al eje vertical", () => {
    const arriba = posicionEnPagina(
      { x: 0, y: 0, anchoMm: 40, altoMm: 40 },
      { margenMm: margen, pagina },
    );

    expect(arriba.xMm).toBe(margen);
    // Pegada al borde de arriba del área útil: su base queda a 450 - 15 - 40.
    expect(arriba.yMm).toBe(pagina.altoMm - margen - 40);
  });

  it("la pieza de más abajo queda justo encima del margen de abajo", () => {
    const areaUtilAlto = pagina.altoMm - margen * 2;
    const abajo = posicionEnPagina(
      { x: 0, y: areaUtilAlto - 40, anchoMm: 40, altoMm: 40 },
      { margenMm: margen, pagina },
    );

    expect(abajo.yMm).toBe(margen);
  });

  it("ninguna pieza del área útil se mete en el margen reservado", () => {
    const areaUtil = {
      ancho: pagina.anchoMm - margen * 2,
      alto: pagina.altoMm - margen * 2,
    };

    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: areaUtil.ancho - 20 }),
        fc.integer({ min: 0, max: areaUtil.alto - 20 }),
        fc.integer({ min: 20, max: 60 }),
        (x, y, lado) => {
          const cabe = x + lado <= areaUtil.ancho && y + lado <= areaUtil.alto;
          fc.pre(cabe);

          const p = posicionEnPagina(
            { x, y, anchoMm: lado, altoMm: lado },
            { margenMm: margen, pagina },
          );

          expect(p.xMm).toBeGreaterThanOrEqual(margen);
          expect(p.yMm).toBeGreaterThanOrEqual(margen);
          expect(p.xMm + lado).toBeLessThanOrEqual(pagina.anchoMm - margen);
          expect(p.yMm + lado).toBeLessThanOrEqual(pagina.altoMm - margen);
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
