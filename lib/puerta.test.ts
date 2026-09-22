import { afterEach, describe, expect, it } from "vitest";
import {
  claveCorrecta,
  claveDeLaCabecera,
  claveDeVisita,
  necesitaPuerta,
  tiendaAbierta,
} from "./puerta";

describe("qué tapa la puerta y qué no", () => {
  it("tapa la tienda entera", () => {
    for (const ruta of ["/", "/acabados", "/editor", "/pedido", "/envio", "/pago", "/admin"]) {
      expect(necesitaPuerta(ruta)).toBe(true);
    }
  });

  /**
   * Lo más importante del archivo. Si esta puerta tapase el aviso de pago,
   * Stripe recibiría un 401, el pedido se quedaría sin confirmar y el
   * cliente habría pagado sin que la tienda se entere.
   */
  it("NO tapa el aviso de pago de Stripe", () => {
    expect(necesitaPuerta("/api/pagos/aviso")).toBe(false);
  });

  it("deja pasar lo que hace falta para pintar la pantalla", () => {
    expect(necesitaPuerta("/_next/static/chunks/main.js")).toBe(false);
    expect(necesitaPuerta("/favicon.ico")).toBe(false);
  });

  // Una ruta que solo *empiece* como el aviso no es el aviso.
  it("no se deja engañar por rutas parecidas", () => {
    expect(necesitaPuerta("/api/pagos/aviso/otra-cosa")).toBe(true);
    expect(necesitaPuerta("/api/pagos")).toBe(true);
  });
});

describe("leer la clave de la cabecera", () => {
  const basica = (usuario: string, clave: string) =>
    "Basic " + btoa(`${usuario}:${clave}`);

  it("saca la contraseña y se desentiende del usuario", () => {
    expect(claveDeLaCabecera(basica("quien-sea", "abretesesamo"))).toBe("abretesesamo");
    expect(claveDeLaCabecera(basica("", "abretesesamo"))).toBe("abretesesamo");
  });

  it("aguanta contraseñas con dos puntos dentro", () => {
    expect(claveDeLaCabecera(basica("yo", "a:b:c"))).toBe("a:b:c");
  });

  it("devuelve null con cualquier cosa rara, en vez de reventar", () => {
    expect(claveDeLaCabecera(null)).toBeNull();
    expect(claveDeLaCabecera("")).toBeNull();
    expect(claveDeLaCabecera("Bearer algo")).toBeNull();
    expect(claveDeLaCabecera("Basic")).toBeNull();
    expect(claveDeLaCabecera("Basic %%%no-es-base64%%%")).toBeNull();
    expect(claveDeLaCabecera("Basic " + btoa("sin-dos-puntos"))).toBeNull();
  });

  it("le da igual cómo esté escrito 'Basic'", () => {
    expect(claveDeLaCabecera("basic " + btoa("yo:clave"))).toBe("clave");
    expect(claveDeLaCabecera("BASIC " + btoa("yo:clave"))).toBe("clave");
  });
});

describe("comparar la clave", () => {
  it("deja pasar la buena y para las demás", async () => {
    expect(await claveCorrecta("abretesesamo", "abretesesamo")).toBe(true);
    expect(await claveCorrecta("abretesesam", "abretesesamo")).toBe(false);
    expect(await claveCorrecta("Abretesesamo", "abretesesamo")).toBe(false);
    expect(await claveCorrecta("", "abretesesamo")).toBe(false);
    expect(await claveCorrecta(null, "abretesesamo")).toBe(false);
  });

  it("no confunde una clave con la misma más cosas detrás", async () => {
    expect(await claveCorrecta("abretesesamo ", "abretesesamo")).toBe(false);
    expect(await claveCorrecta("abretesesamoX", "abretesesamo")).toBe(false);
  });
});

describe("si la tienda está abierta al público", () => {
  const original = process.env.TIENDA_ABIERTA;
  afterEach(() => {
    if (original === undefined) delete process.env.TIENDA_ABIERTA;
    else process.env.TIENDA_ABIERTA = original;
  });

  // Cerrada mientras no se diga lo contrario: salir de un buscador cuesta
  // semanas y entrar cuesta un día, así que el fallo barato es el de
  // quedarse fuera de más.
  it("cerrada si nadie ha dicho nada", () => {
    delete process.env.TIENDA_ABIERTA;
    expect(tiendaAbierta()).toBe(false);
  });

  it("abierta solo con un sí explícito", () => {
    process.env.TIENDA_ABIERTA = "si";
    expect(tiendaAbierta()).toBe(true);

    process.env.TIENDA_ABIERTA = "sí";
    expect(tiendaAbierta()).toBe(true);

    process.env.TIENDA_ABIERTA = "SI";
    expect(tiendaAbierta()).toBe(true);
  });

  it("cualquier otra cosa la deja cerrada", () => {
    for (const valor of ["", " ", "no", "true", "1", "quizá", "abierta"]) {
      process.env.TIENDA_ABIERTA = valor;
      expect(tiendaAbierta()).toBe(false);
    }
  });

  // Lo importante de todo esto: quitar la contraseña para poder enseñar la
  // tienda no es lo mismo que abrirla, y una cosa no arrastra a la otra.
  it("quitar la contraseña no la abre", () => {
    delete process.env.TIENDA_CLAVE_VISITA;
    delete process.env.TIENDA_ABIERTA;

    expect(claveDeVisita()).toBeNull();
    expect(tiendaAbierta()).toBe(false);
  });
});
