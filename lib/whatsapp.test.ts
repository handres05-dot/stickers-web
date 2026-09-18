import { describe, expect, it } from "vitest";
import { enlaceWhatsApp, mensajeParaPedido, telefonoInternacional } from "./whatsapp";

describe("teléfono en formato internacional", () => {
  // El cliente lo escribe como le da la gana; WhatsApp solo entiende una
  // forma. Si esto falla, el enlace abre una conversación con nadie.
  it("acepta un móvil español escrito de cualquier manera", () => {
    expect(telefonoInternacional("612345678")).toBe("34612345678");
    expect(telefonoInternacional("612 34 56 78")).toBe("34612345678");
    expect(telefonoInternacional("612-345-678")).toBe("34612345678");
    expect(telefonoInternacional(" 612.345.678 ")).toBe("34612345678");
  });

  it("no le pone el prefijo dos veces", () => {
    expect(telefonoInternacional("+34 612 345 678")).toBe("34612345678");
    expect(telefonoInternacional("34612345678")).toBe("34612345678");
  });

  it("respeta un número de otro país", () => {
    expect(telefonoInternacional("+351 912 345 678")).toBe("351912345678");
  });

  it("devuelve null cuando no es un número usable", () => {
    expect(telefonoInternacional("12345")).toBeNull();
    expect(telefonoInternacional("")).toBeNull();
    expect(telefonoInternacional("no es un telefono")).toBeNull();
  });
});

describe("enlace de WhatsApp", () => {
  it("lleva el número y el mensaje ya escrito", () => {
    const enlace = enlaceWhatsApp("612345678", "Hola Marta, por tu pedido EV8F-DKX9.");

    expect(enlace).toContain("https://wa.me/34612345678");
    expect(enlace).toContain(encodeURIComponent("EV8F-DKX9"));
  });

  it("no inventa un enlace si el teléfono no vale", () => {
    expect(enlaceWhatsApp("123", "hola")).toBeNull();
  });

  it("saluda por el nombre de pila, y sin él si no lo hay", () => {
    expect(mensajeParaPedido("EV8F-DKX9", "Marta Ruiz")).toContain("Hola Marta");
    expect(mensajeParaPedido("EV8F-DKX9", null)).toContain("Hola,");
    expect(mensajeParaPedido("EV8F-DKX9", null)).toContain("EV8F-DKX9");
  });
});
