import { describe, expect, it } from "vitest";
import { correoParaCliente, idiomaDe, type DatosDelCorreo } from "./plantillas";

const DATOS: DatosDelCorreo = {
  codigo: "EV8F-DKX9",
  nombre: "Marta Ruiz López",
  idioma: "es",
  materiales: [
    { nombre: "Vinilo blanco mate", hojas: 2, stickers: 40 },
    { nombre: "Papel adhesivo", hojas: 1, stickers: 1 },
  ],
  totalCents: 4853,
  envio: {
    metodo: "Correos carta certificada",
    precioCents: 653,
    puntoDeRecogida: null,
    direccion: ["Calle Mayor 14", "08001 Barcelona", "Barcelona"],
  },
  plazo: { diasMin: 1, diasMax: 2 },
  numeroSeguimiento: "PK123456789ES",
  contacto: "hola@visualstickers.es",
};

describe("correos al cliente", () => {
  it("pagado: saluda por el nombre, resume el pedido y lo cobrado", () => {
    const { asunto, texto, html } = correoParaCliente("pagado", DATOS);
    expect(asunto).toBe("Hemos recibido tu pedido EV8F-DKX9");
    expect(texto).toContain("Hola, Marta:");
    expect(texto).toContain("Vinilo blanco mate: 2 hojas · 40 stickers");
    expect(texto).toContain("Papel adhesivo: 1 hoja · 1 sticker");
    expect(texto).toMatch(/Total pagado: 48,53\s€/);
    expect(texto).toContain("1 a 2 días hábiles");
    expect(texto).toContain("Calle Mayor 14, 08001 Barcelona");
    expect(texto).toContain("hola@visualstickers.es");
    expect(html).toContain('<html lang="es">');
  });

  it("enviado: lleva el número de seguimiento, bien visible", () => {
    const { asunto, texto, html } = correoParaCliente("enviado", DATOS);
    expect(asunto).toBe("Tu pedido EV8F-DKX9 ya va de camino");
    expect(texto).toContain("Número de seguimiento: PK123456789ES");
    expect(html).toContain("PK123456789ES");
    // Ya no repite el importe: eso iba en el primero.
    expect(texto).not.toContain("Total pagado");
  });

  it("enviado con recogida: dice dónde recogerlo y no habla de seguimiento", () => {
    const datos = { ...DATOS, envio: { ...DATOS.envio, puntoDeRecogida: "Taller de Gràcia" } };
    const { asunto, texto } = correoParaCliente("enviado", datos);
    expect(asunto).toBe("Tu pedido EV8F-DKX9 ya está listo para recoger");
    expect(texto).toContain("Taller de Gràcia");
    expect(texto).not.toContain("seguimiento");
  });

  it("en catalán, con los materiales traducidos", () => {
    const ca = { ...DATOS, idioma: "ca" as const };
    expect(correoParaCliente("pagado", ca).asunto).toBe("Hem rebut la teva comanda EV8F-DKX9");
    expect(correoParaCliente("produccion", ca).asunto).toBe("La teva comanda EV8F-DKX9 ja s'està imprimint");
    const { texto, html } = correoParaCliente("pagado", ca);
    expect(texto).toContain("Vinil blanc mat: 2 fulls · 40 adhesius");
    expect(texto).toContain("1 a 2 dies feiners");
    expect(html).toContain('<html lang="ca">');
  });

  it("escapa lo que escribe el cliente", () => {
    const { html } = correoParaCliente("pagado", { ...DATOS, nombre: "<script>x</script>" });
    expect(html).not.toContain("<script>");
  });

  it("idioma desconocido: castellano", () => {
    expect(idiomaDe("fr")).toBe("es");
    expect(idiomaDe(null)).toBe("es");
    expect(idiomaDe("ca")).toBe("ca");
  });
});

import { limpiarSeguimiento } from "@/lib/admin/pedidos";

describe("número de seguimiento", () => {
  it("se guarda limpio, como lo escribe Correos", () => {
    expect(limpiarSeguimiento(" pk 1234 5678 es ")).toBe("PK12345678ES");
    expect(limpiarSeguimiento("   ")).toBeNull();
    expect(limpiarSeguimiento(undefined)).toBeNull();
    expect(() => limpiarSeguimiento("<b>")).toThrow();
  });
});
