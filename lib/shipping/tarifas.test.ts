import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  pesoDelEnvioGramos,
  precioEnvioCents,
  type MetodoDeEnvio,
} from "./tarifas";

function metodo(parcial: Partial<MetodoDeEnvio> = {}): MetodoDeEnvio {
  return {
    id: "correos-48",
    nombre: "Correos 48-72 h",
    descripcion: "En un sobre rígido, sin doblar",
    precioBaseCents: 495,
    pliegosIncluidos: 10,
    precioPorPliegoExtraCents: 25,
    diasMin: 2,
    diasMax: 3,
    ...parcial,
  };
}

describe("precio del envío (FR-018)", () => {
  it("hasta el corte, tarifa plana", () => {
    expect(precioEnvioCents(metodo(), 1)).toBe(495);
    expect(precioEnvioCents(metodo(), 5)).toBe(495);
    expect(precioEnvioCents(metodo(), 10)).toBe(495);
  });

  it("pasado el corte, suplemento por cada hoja de más", () => {
    expect(precioEnvioCents(metodo(), 11)).toBe(495 + 25);
    expect(precioEnvioCents(metodo(), 15)).toBe(495 + 25 * 5);
  });

  it("no acepta un pedido sin hojas", () => {
    expect(() => precioEnvioCents(metodo(), 0)).toThrow();
    expect(() => precioEnvioCents(metodo(), -3)).toThrow();
  });

  it("no acepta una tarifa mal configurada", () => {
    expect(() => precioEnvioCents(metodo({ precioBaseCents: -1 }), 1)).toThrow();
    expect(() => precioEnvioCents(metodo({ pliegosIncluidos: 0 }), 1)).toThrow();
    expect(() =>
      precioEnvioCents(metodo({ precioPorPliegoExtraCents: -5 }), 1),
    ).toThrow();
  });

  // La propiedad que protege el dinero: mandar más nunca puede salir más
  // barato, y el importe siempre es un número de céntimos entero.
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

          const precio = precioEnvioCents(tarifa, hojas);
          const precioConUnaMas = precioEnvioCents(tarifa, hojas + 1);

          expect(Number.isInteger(precio)).toBe(true);
          expect(precio).toBeGreaterThanOrEqual(0);
          expect(precioConUnaMas).toBeGreaterThanOrEqual(precio);
        },
      ),
    );
  });
});

describe("peso del envío", () => {
  // Hace falta para pedirle tarifa a un transportista cuando se conecte su
  // API: casi todos cobran por peso.
  it("crece con las hojas y nunca es cero", () => {
    expect(pesoDelEnvioGramos(1)).toBeGreaterThan(0);
    expect(pesoDelEnvioGramos(10)).toBeGreaterThan(pesoDelEnvioGramos(1));
  });

  // Diez hojas de vinilo pesan poco: el envío entra en el tramo más barato
  // de casi cualquier transportista, y eso es lo que hace viable la tarifa
  // plana de FR-018.
  it("diez hojas con su embalaje no llegan al kilo", () => {
    expect(pesoDelEnvioGramos(10)).toBeLessThan(1000);
  });

  it("es un número entero de gramos", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 500 }), (hojas) => {
        expect(Number.isInteger(pesoDelEnvioGramos(hojas))).toBe(true);
      }),
    );
  });
});
