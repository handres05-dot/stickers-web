import { afterEach, describe, expect, it, vi } from "vitest";
import { cobroConfigurado, modoDePruebas, pasarela, simulacionForzada } from "./index";

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Las claves no valen para nada: solo tienen que estar. */
function conStripeConfigurado() {
  vi.stubEnv("STRIPE_CLAVE_SECRETA", "sk_test_de_mentira");
  vi.stubEnv("STRIPE_SECRETO_WEBHOOK", "whsec_de_mentira");
}

describe("simulacionForzada", () => {
  it("se enciende con PAGO_SIMULADO puesto", () => {
    vi.stubEnv("PAGO_SIMULADO", "si");
    expect(simulacionForzada()).toBe(true);
  });

  // Quien lo escriba con acento o ponga un 1 quiere lo mismo.
  it("entiende las formas en que se escribe un sí", () => {
    for (const valor of ["si", "sí", "SI", " Si ", "1", "true"]) {
      vi.stubEnv("PAGO_SIMULADO", valor);
      expect(simulacionForzada(), valor).toBe(true);
    }
  });

  it("está apagado mientras no se ponga", () => {
    expect(simulacionForzada()).toBe(false);
    vi.stubEnv("PAGO_SIMULADO", "");
    expect(simulacionForzada()).toBe(false);
    vi.stubEnv("PAGO_SIMULADO", "no");
    expect(simulacionForzada()).toBe(false);
  });
});

describe("con el interruptor puesto y Stripe configurado", () => {
  it("cobra de mentira aunque las claves estén ahí", () => {
    conStripeConfigurado();
    vi.stubEnv("PAGO_SIMULADO", "si");

    expect(pasarela().esReal).toBe(false);
    // Lo que hace que la pantalla de pago avise de que no se cobra de
    // verdad, y que vuelva a aparecer el atajo de completar sin pagar.
    expect(cobroConfigurado()).toBe(false);
    expect(modoDePruebas()).toBe(true);
  });

  it("sin el interruptor, las mismas claves cobran de verdad", () => {
    conStripeConfigurado();

    expect(pasarela().esReal).toBe(true);
    expect(cobroConfigurado()).toBe(true);
    expect(modoDePruebas()).toBe(false);
  });
});

/**
 * El candado que importa.
 *
 * Una tienda publicada no da por pagado un pedido que nadie ha pagado, y no
 * hay variable de entorno que la convenza de lo contrario.
 */
describe("en producción", () => {
  it("el interruptor se ignora: se cobra con Stripe igual", () => {
    vi.stubEnv("NODE_ENV", "production");
    conStripeConfigurado();
    vi.stubEnv("PAGO_SIMULADO", "si");

    expect(simulacionForzada()).toBe(false);
    expect(pasarela().esReal).toBe(true);
    expect(cobroConfigurado()).toBe(true);
    expect(modoDePruebas()).toBe(false);
  });

  it("y sin claves se niega a cobrar en vez de fingir", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PAGO_SIMULADO", "si");

    expect(() => pasarela()).toThrow(/no se puede cobrar/);
  });
});
