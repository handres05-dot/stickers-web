import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  admitePaquete,
  leerTramosPeso,
  pesoDelEnvioGramos,
  precioEnvioCents,
  type MetodoDeEnvio,
} from "./tarifas";

function metodo(parcial: Partial<MetodoDeEnvio> = {}): MetodoDeEnvio {
  return {
    id: "correos-48",
    nombre: "Correos 48-72 h",
    descripcion: "En sobre",
    precioBaseCents: 495,
    pliegosIncluidos: 10,
    precioPorPliegoExtraCents: 25,
    diasMin: 2,
    diasMax: 3,
    ...parcial,
  };
}

const paquete = (hojas: number, gramos = 100) => ({ hojas, gramos });

describe("tarifa por hojas (FR-018)", () => {
  it("hasta el corte, tarifa plana", () => {
    expect(precioEnvioCents(metodo(), paquete(1))).toBe(495);
    expect(precioEnvioCents(metodo(), paquete(10))).toBe(495);
  });

  it("pasado el corte, suplemento por cada hoja de más", () => {
    expect(precioEnvioCents(metodo(), paquete(11))).toBe(495 + 25);
    expect(precioEnvioCents(metodo(), paquete(15))).toBe(495 + 25 * 5);
  });

  it("no acepta un pedido sin hojas", () => {
    expect(() => precioEnvioCents(metodo(), paquete(0))).toThrow();
  });

  it("no acepta una tarifa mal configurada", () => {
    expect(() => precioEnvioCents(metodo({ precioBaseCents: -1 }), paquete(1))).toThrow();
    expect(() => precioEnvioCents(metodo({ pliegosIncluidos: 0 }), paquete(1))).toThrow();
  });

  it("nunca baja al añadir hojas, y siempre son céntimos enteros", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 200 }),
        fc.integer({ min: 1, max: 50 }),
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 0, max: 3000 }),
        (hojas, incluidos, extra, base) => {
          const tarifa = metodo({
            precioBaseCents: base,
            pliegosIncluidos: incluidos,
            precioPorPliegoExtraCents: extra,
          });
          const precio = precioEnvioCents(tarifa, paquete(hojas));
          expect(Number.isInteger(precio)).toBe(true);
          expect(precioEnvioCents(tarifa, paquete(hojas + 1))).toBeGreaterThanOrEqual(precio);
        },
      ),
    );
  });
});

describe("tarifa por peso: carta certificada de Correos 2026", () => {
  const carta = metodo({ tramosPeso: "100:653,500:848,1000:1168,2000:1223" });

  it("lee los tramos aunque vengan desordenados", () => {
    expect(leerTramosPeso("500:848, 100:653")).toEqual([
      { hastaGramos: 100, precioCents: 653 },
      { hastaGramos: 500, precioCents: 848 },
    ]);
    expect(leerTramosPeso("")).toEqual([]);
    expect(() => leerTramosPeso("cien:653")).toThrow();
  });

  it("cobra el tramo en el que cae el peso, sin mirar las hojas", () => {
    expect(precioEnvioCents(carta, paquete(1, 72))).toBe(653);
    expect(precioEnvioCents(carta, paquete(40, 100))).toBe(653);
    expect(precioEnvioCents(carta, paquete(3, 101))).toBe(848);
    expect(precioEnvioCents(carta, paquete(9, 1500))).toBe(1223);
  });

  it("por encima del último tramo no se ofrece", () => {
    expect(admitePaquete(carta, paquete(1, 2000))).toBe(true);
    expect(admitePaquete(carta, paquete(1, 2001))).toBe(false);
    expect(admitePaquete(metodo(), paquete(1, 99_999))).toBe(true);
  });

  it("más peso nunca sale más barato", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1999 }), (gramos) => {
        expect(precioEnvioCents(carta, paquete(1, gramos + 1))).toBeGreaterThanOrEqual(
          precioEnvioCents(carta, paquete(1, gramos)),
        );
      }),
    );
  });
});

describe("peso del envío: stickers sueltos", () => {
  it("sin stickers pesa solo el sobre", () => {
    expect(pesoDelEnvioGramos(0)).toBe(50);
  });

  // Un A3 útil lleno de stickers (277 × 390 mm) viaja en el tramo de 100 g:
  // el sobrante de la hoja se queda en el taller.
  it("una hoja llena de stickers sueltos no pasa de 100 g", () => {
    expect(pesoDelEnvioGramos(277 * 390)).toBeLessThanOrEqual(100);
  });

  it("crece con la superficie", () => {
    expect(pesoDelEnvioGramos(400_000)).toBeGreaterThan(pesoDelEnvioGramos(100_000));
  });
});
