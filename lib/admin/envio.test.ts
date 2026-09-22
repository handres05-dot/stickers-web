import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { guardarMetodoEnvio } from "./envio";

describe("guardarMetodoEnvio", () => {
  it("guarda las tarifas de una forma de envío", async () => {
    const metodo = await db.metodoEnvio.create({
      data: { nombre: "Estándar", descripcion: "Sobre rígido", precioBaseCents: 495 },
    });

    const resultado = await guardarMetodoEnvio({
      metodoId: metodo.id,
      precioBaseCents: 550,
      pliegosIncluidos: 10,
      precioPorPliegoExtraCents: 30,
      diasMin: 2,
      diasMax: 3,
      activo: true,
    });
    expect(resultado.ok).toBe(true);

    const guardado = await db.metodoEnvio.findUniqueOrThrow({ where: { id: metodo.id } });
    expect(guardado.precioBaseCents).toBe(550);
  });

  it("rechaza un plazo máximo menor que el mínimo", async () => {
    const metodo = await db.metodoEnvio.create({
      data: { nombre: "Urgente", descripcion: "Al día siguiente", precioBaseCents: 795 },
    });

    const resultado = await guardarMetodoEnvio({
      metodoId: metodo.id,
      precioBaseCents: 795,
      pliegosIncluidos: 10,
      precioPorPliegoExtraCents: 35,
      diasMin: 5,
      diasMax: 1,
      activo: true,
    });
    expect(resultado.ok).toBe(false);
  });
});
