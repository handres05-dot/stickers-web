import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  amortizacionPor100Hojas,
  costeDeHoja,
  energiaPor100Hojas,
  precioDeHoja,
  suplementoDeCorte,
  configuracionDePrecio,
  type Consumibles,
  type Taller,
  type Venta,
} from "./hoja";

/** Los consumibles del ejemplo del taller: 0,31 + 0,12 + 0,05 = 0,48 €. */
const CONSUMIBLES: Consumibles = {
  materialCents: 31,
  tintaCents: 12,
  laminadoCents: 5,
};

const TALLER: Taller = {
  manoDeObraCents: 100, // cargar, vigilar y empaquetar: 1,00 € por hoja
  corteCentsPor100Piezas: 150, // 1,50 € cada 100 piezas → 1,5 cént. la pieza
  retirarCentsPor100Piezas: 42, // 0,42 € cada 100 piezas → 0,42 cént. la pieza
  embalajeCents: 3,
  energiaPor100HojasCents: 45, // 0,45 € los 100 → 0,45 cént. por hoja
  amortizacionPor100HojasCents: 1350, // 13,50 € los 100 → 13,5 cént. por hoja
  mermaCents: 2,
  gastosGeneralesCents: 23,
};

// Los tramos del SDD: +3 € desde 11 piezas, +6 € desde 26, +9 € desde 51.
const VENTA: Venta = {
  precioHojaCents: 1800,
  suplementosCorte: [
    { desdePiezas: 11, suplementoCents: 300 },
    { desdePiezas: 26, suplementoCents: 600 },
    { desdePiezas: 51, suplementoCents: 900 },
  ],
};

describe("costeDeHoja", () => {
  // La cuenta a mano de una hoja con 54 pegatinas, en céntimos:
  //   material 31 + tinta 12 + laminado 5           =  48,000  (fijo)
  //   mano de obra                                  = 100,000  (fijo)
  //   embalaje                                      =   3,000  (fijo)
  //   merma                                         =   2,000  (fijo)
  //   gastos generales                              =  23,000  (fijo)
  //   energía  (45 / 100 hojas)                     =   0,450  (fijo)
  //   amortización (1350 / 100 hojas)               =  13,500  (fijo)
  //   corte: 54 × (150 / 100)                       =  81,000  (por pieza)
  //   retirar: 54 × (42 / 100)                      =  22,680  (por pieza)
  //                                                    -------
  //   total                                         = 293,630 → 2,94 €
  it("desglosa la hoja concepto a concepto", () => {
    const coste = costeDeHoja(54, CONSUMIBLES, TALLER);

    expect(coste.materialMilesimas).toBe(31_000);
    expect(coste.tintaMilesimas).toBe(12_000);
    expect(coste.laminadoMilesimas).toBe(5_000);
    expect(coste.manoDeObraMilesimas).toBe(100_000);
    expect(coste.embalajeMilesimas).toBe(3_000);
    expect(coste.mermaMilesimas).toBe(2_000);
    expect(coste.gastosGeneralesMilesimas).toBe(23_000);
    expect(coste.energiaMilesimas).toBe(450);
    expect(coste.amortizacionMilesimas).toBe(13_500);
    expect(coste.corteMilesimas).toBe(81_000);
    expect(coste.retirarMilesimas).toBe(22_680);
    expect(coste.totalMilesimas).toBe(293_630);
    expect(coste.totalCents).toBe(294);
  });

  // Es la razón de que estas dos partidas vayan "por 100 hojas" y no como
  // importe suelto: en céntimos enteros la energía sería cero y un concepto
  // entero desaparecería de la cuenta.
  it("la energía no se pierde por redondeo, aunque sea media décima de céntimo", () => {
    const coste = costeDeHoja(54, CONSUMIBLES, TALLER);

    expect(coste.energiaMilesimas).toBeGreaterThan(0);
    expect(coste.energiaMilesimas).toBeLessThan(1000); // menos de un céntimo
  });

  // Mismo motivo para el corte y el retirar sobrantes: van "por 100 piezas"
  // porque una pieza sola cuesta una fracción de céntimo.
  it("el corte y el retirado no se pierden por redondeo", () => {
    const coste = costeDeHoja(1, CONSUMIBLES, TALLER);

    expect(coste.corteMilesimas).toBeGreaterThan(0);
    expect(coste.retirarMilesimas).toBeGreaterThan(0);
  });

  // Lo que el dueño eligió: el corte y el retirado suben con las piezas, y
  // el resto de la hoja no se mueve.
  it("el corte y el retirado suben con las piezas; lo demás no", () => {
    const pocas = costeDeHoja(24, CONSUMIBLES, TALLER);
    const muchas = costeDeHoja(216, CONSUMIBLES, TALLER);

    expect(muchas.corteMilesimas).toBe(pocas.corteMilesimas * 9);
    expect(muchas.retirarMilesimas).toBe(pocas.retirarMilesimas * 9);
    expect(muchas.materialMilesimas).toBe(pocas.materialMilesimas);
    expect(muchas.amortizacionMilesimas).toBe(pocas.amortizacionMilesimas);
    expect(muchas.manoDeObraMilesimas).toBe(pocas.manoDeObraMilesimas);
    expect(muchas.totalCents).toBeGreaterThan(pocas.totalCents);
  });

  // Cada partida es hoy un número suelto: cambiar el material no mueve la
  // merma sola, hay que revisarla a mano si el material sube de precio.
  it("cada partida es independiente: cambiar el material no toca la merma", () => {
    const caro = costeDeHoja(54, { ...CONSUMIBLES, materialCents: 62 }, TALLER);
    expect(caro.mermaMilesimas).toBe(2_000);
    expect(caro.materialMilesimas).toBe(62_000);
  });

  // Aunque no lleve ni una pegatina, el material y el arranque ya están
  // pagados: por eso hace falta un mínimo de hoja.
  it("una hoja vacía sigue costando el material y el arranque", () => {
    const vacia = costeDeHoja(0, CONSUMIBLES, TALLER);

    expect(vacia.corteMilesimas).toBe(0);
    expect(vacia.retirarMilesimas).toBe(0);
    expect(vacia.manoDeObraMilesimas).toBe(100_000);
    expect(vacia.totalCents).toBeGreaterThan(150);
  });

  it("las partidas suman exactamente el total, sin céntimos perdidos", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 }), (stickers) => {
        const c = costeDeHoja(stickers, CONSUMIBLES, TALLER);
        const partidas =
          c.materialMilesimas +
          c.tintaMilesimas +
          c.laminadoMilesimas +
          c.manoDeObraMilesimas +
          c.corteMilesimas +
          c.retirarMilesimas +
          c.embalajeMilesimas +
          c.energiaMilesimas +
          c.amortizacionMilesimas +
          c.mermaMilesimas +
          c.gastosGeneralesMilesimas;

        expect(partidas).toBe(c.totalMilesimas);
      }),
    );
  });

  it("todo son enteros no negativos y más piezas nunca cuestan menos", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 400 }), (stickers) => {
        const c = costeDeHoja(stickers, CONSUMIBLES, TALLER);
        for (const n of Object.values(c)) {
          expect(Number.isInteger(n)).toBe(true);
          expect(n).toBeGreaterThanOrEqual(0);
        }
        expect(
          costeDeHoja(stickers + 1, CONSUMIBLES, TALLER).totalMilesimas,
        ).toBeGreaterThanOrEqual(c.totalMilesimas);
      }),
    );
  });

  it("rechaza datos imposibles en vez de colar un coste raro", () => {
    expect(() => costeDeHoja(-1, CONSUMIBLES, TALLER)).toThrow();
    expect(() => costeDeHoja(10, { ...CONSUMIBLES, materialCents: 12.5 }, TALLER)).toThrow();
    expect(() => costeDeHoja(10, CONSUMIBLES, { ...TALLER, mermaCents: -1 })).toThrow();
  });
});

describe("suplementoDeCorte", () => {
  it("sigue los tramos del SDD", () => {
    const tramos = VENTA.suplementosCorte;
    expect(suplementoDeCorte(1, tramos)).toBe(0);
    expect(suplementoDeCorte(10, tramos)).toBe(0);
    expect(suplementoDeCorte(11, tramos)).toBe(300);
    expect(suplementoDeCorte(25, tramos)).toBe(300);
    expect(suplementoDeCorte(26, tramos)).toBe(600);
    expect(suplementoDeCorte(50, tramos)).toBe(600);
    expect(suplementoDeCorte(51, tramos)).toBe(900);
    expect(suplementoDeCorte(400, tramos)).toBe(900);
  });

  it("manda el tramo alcanzado más alto aunque vengan desordenados", () => {
    const desordenados = [...VENTA.suplementosCorte].reverse();
    expect(suplementoDeCorte(30, desordenados)).toBe(600);
  });

  it("sin tramos no hay suplemento", () => {
    expect(suplementoDeCorte(80, [])).toBe(0);
  });
});

describe("precioDeHoja", () => {
  it("una hoja con pocas piezas cuesta el precio del material, entera", () => {
    const precio = precioDeHoja(1, CONSUMIBLES, TALLER, VENTA);
    expect(precio.precioCents).toBe(1800);
    expect(precio.suplementoCorteCents).toBe(0);
  });

  it("suma el suplemento de corte según las piezas", () => {
    expect(precioDeHoja(20, CONSUMIBLES, TALLER, VENTA).precioCents).toBe(2100);
    expect(precioDeHoja(40, CONSUMIBLES, TALLER, VENTA).precioCents).toBe(2400);
    expect(precioDeHoja(54, CONSUMIBLES, TALLER, VENTA).precioCents).toBe(2700);
  });

  it("una hoja vacía no se cobra", () => {
    expect(precioDeHoja(0, CONSUMIBLES, TALLER, VENTA).precioCents).toBe(0);
  });

  it("a más piezas, nunca menos precio, y nunca por debajo del de la hoja", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 400 }), (stickers) => {
        const precio = precioDeHoja(stickers, CONSUMIBLES, TALLER, VENTA);
        expect(Number.isInteger(precio.precioCents)).toBe(true);
        expect(precio.precioCents).toBeGreaterThanOrEqual(VENTA.precioHojaCents);
        expect(
          precioDeHoja(stickers + 1, CONSUMIBLES, TALLER, VENTA).precioCents,
        ).toBeGreaterThanOrEqual(precio.precioCents);
      }),
    );
  });

  it("el coste se sigue calculando, para el margen del panel", () => {
    const precio = precioDeHoja(54, CONSUMIBLES, TALLER, VENTA);
    expect(precio.coste.totalCents).toBe(294);
  });

  it("rechaza un precio de hoja imposible", () => {
    expect(() =>
      precioDeHoja(54, CONSUMIBLES, TALLER, { ...VENTA, precioHojaCents: -1 }),
    ).toThrow();
  });
});

describe("configuracionDePrecio", () => {
  it("sin ajustes guardados usa los tramos de partida del SDD", () => {
    const config = configuracionDePrecio(
      { ...CONSUMIBLES, precioHojaCents: 1400 },
      null,
    );
    expect(config.venta).toEqual({ ...VENTA, precioHojaCents: 1400 });
  });
});

describe("amortizacionPor100Hojas", () => {
  // Un plóter de 1.500 € que aguanta 20.000 hojas pone 7,5 céntimos en cada
  // una: por hoja no se puede escribir en céntimos enteros, por 100 sí.
  it("reparte la máquina entre las hojas de su vida útil", () => {
    expect(amortizacionPor100Hojas(150_000, 20_000)).toBe(750); // 7,50 € los 100
  });

  it("una máquina que dura el doble pone la mitad", () => {
    expect(amortizacionPor100Hojas(150_000, 40_000)).toBe(375);
  });

  it("rechaza una vida útil de cero hojas en vez de dividir por cero", () => {
    expect(() => amortizacionPor100Hojas(150_000, 0)).toThrow();
  });
});

describe("energiaPor100Hojas", () => {
  // Impresora y plóter sumando 500 W durante 5 minutos por hoja, a 0,15 €/kWh.
  it("calcula la luz de imprimir y cortar", () => {
    expect(energiaPor100Hojas(500, 300, 15)).toBe(63); // 0,63 € los 100
  });

  // El dato que responde a la pregunta de siempre: la energía no llega ni al
  // 1 % del coste de una hoja.
  it("la luz de una hoja no llega ni a un céntimo", () => {
    expect(energiaPor100Hojas(500, 300, 15) / 100).toBeLessThan(1);
  });

  it("apagar la máquina no gasta nada", () => {
    expect(energiaPor100Hojas(0, 300, 15)).toBe(0);
    expect(energiaPor100Hojas(500, 0, 15)).toBe(0);
  });
});
