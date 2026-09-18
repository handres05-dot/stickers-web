import { describe, expect, it } from "vitest";
import { diasHabilesDesde, haceCuanto } from "./fechas";

const AHORA = new Date("2026-09-18T12:00:00");

function hace(ms: number): Date {
  return new Date(AHORA.getTime() - ms);
}

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

describe("hace cuánto", () => {
  it("lo dice como lo diría una persona", () => {
    expect(haceCuanto(hace(30 * 1000), AHORA)).toBe("hace un momento");
    expect(haceCuanto(hace(20 * MINUTO), AHORA)).toBe("hace 20 minutos");
    expect(haceCuanto(hace(1 * HORA), AHORA)).toBe("hace 1 hora");
    expect(haceCuanto(hace(5 * HORA), AHORA)).toBe("hace 5 horas");
    expect(haceCuanto(hace(1 * DIA), AHORA)).toBe("ayer");
    expect(haceCuanto(hace(3 * DIA), AHORA)).toBe("hace 3 días");
    expect(haceCuanto(hace(9 * DIA), AHORA)).toBe("hace 1 semana");
    expect(haceCuanto(hace(40 * DIA), AHORA)).toBe("hace 1 mes");
  });

  it("no dice disparates si la fecha está en el futuro", () => {
    expect(haceCuanto(new Date(AHORA.getTime() + HORA), AHORA)).toBe("ahora mismo");
  });
});

describe("días laborables transcurridos (FR-019)", () => {
  // Lo importante: el taller no imprime en fin de semana, así que un
  // pedido del viernes por la tarde no lleva tres días de retraso el lunes.
  it("no cuenta el fin de semana", () => {
    const viernes = new Date("2026-09-11T17:00:00");
    const lunes = new Date("2026-09-14T09:00:00");

    expect(diasHabilesDesde(viernes, lunes)).toBe(1);
  });

  it("el mismo día son cero", () => {
    const manana = new Date("2026-09-14T09:00:00");
    const tarde = new Date("2026-09-14T20:00:00");

    expect(diasHabilesDesde(manana, tarde)).toBe(0);
  });

  it("de lunes a viernes son cuatro", () => {
    expect(
      diasHabilesDesde(new Date("2026-09-14T09:00:00"), new Date("2026-09-18T09:00:00")),
    ).toBe(4);
  });

  it("una semana entera son cinco laborables", () => {
    expect(
      diasHabilesDesde(new Date("2026-09-14T09:00:00"), new Date("2026-09-21T09:00:00")),
    ).toBe(5);
  });

  it("una fecha futura no cuenta hacia atrás", () => {
    expect(
      diasHabilesDesde(new Date("2026-09-21T09:00:00"), new Date("2026-09-14T09:00:00")),
    ).toBe(0);
  });
});
