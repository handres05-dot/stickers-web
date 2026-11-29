import { afterEach, describe, expect, it, vi } from "vitest";
import { entrarComoAdmin, haySesionAdmin, panelSinClave } from "./acceso";

/**
 * El panel no pide contraseña mientras la tienda no pueda vender.
 *
 * Lo que se prueba aquí es el interruptor, no la cerradura: que esté atado
 * a `TIENDA_ABIERTA` y no a otra variable suelta que alguien tenga que
 * acordarse de poner. El día que la tienda abra, estas pruebas son las que
 * avisan si la cerradura no ha vuelto.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("el panel sin contraseña", () => {
  it("se abre solo mientras la tienda está cerrada", () => {
    vi.stubEnv("TIENDA_ABIERTA", undefined);
    expect(panelSinClave()).toBe(true);
  });

  it("vuelve a pedir contraseña en cuanto la tienda abre", () => {
    for (const valor of ["si", "sí", "SI", " Sí "]) {
      vi.stubEnv("TIENDA_ABIERTA", valor);
      expect(panelSinClave()).toBe(false);
    }
  });

  // Cualquier otra cosa escrita ahí es la tienda cerrada: es el lado seguro
  // para la tienda, aunque sea el flojo para el panel. Que los dos lean la
  // misma variable de la misma forma vale más que afinar aquí.
  it("cualquier otro valor cuenta como cerrada", () => {
    for (const valor of ["", "no", "sip", "true", "1"]) {
      vi.stubEnv("TIENDA_ABIERTA", valor);
      expect(panelSinClave()).toBe(true);
    }
  });

  it("deja entrar sin cookie de sesión", async () => {
    vi.stubEnv("TIENDA_ABIERTA", undefined);
    await expect(haySesionAdmin()).resolves.toBe(true);
  });

  // Sin las dos variables del panel no hay forma de comprobar nada, así que
  // con la tienda abierta y el panel sin configurar no entra nadie. Es el
  // único caso en que el panel queda inaccesible, y es el correcto.
  it("con la tienda abierta y sin contraseña configurada, no entra nadie", async () => {
    vi.stubEnv("TIENDA_ABIERTA", "si");
    vi.stubEnv("ADMIN_SIN_CLAVE", "");
    vi.stubEnv("ADMIN_CLAVE_HUELLA", "");
    vi.stubEnv("ADMIN_SESION_SECRETO", "");

    await expect(haySesionAdmin()).resolves.toBe(false);
  });
});

/**
 * El interruptor de «que no la pida nunca» (`ADMIN_SIN_CLAVE`).
 *
 * Es una decisión del dueño, no un descuido, y por eso tiene pruebas: lo
 * que hay que poder demostrar es que manda sobre la regla automática y que
 * hace falta escribirlo a propósito para que se active.
 */
describe("ADMIN_SIN_CLAVE", () => {
  it("manda aunque la tienda esté abierta", () => {
    vi.stubEnv("TIENDA_ABIERTA", "si");
    vi.stubEnv("ADMIN_SIN_CLAVE", "si");

    expect(panelSinClave()).toBe(true);
  });

  it("también deja entrar sin cookie con la tienda abierta", async () => {
    vi.stubEnv("TIENDA_ABIERTA", "si");
    vi.stubEnv("ADMIN_SIN_CLAVE", "si");

    await expect(haySesionAdmin()).resolves.toBe(true);
  });

  // Quitar la variable tiene que bastar para que vuelva la cerradura: es la
  // marcha atrás, y si no funciona no hay forma de cerrar el panel salvo
  // tocando el código.
  it("al quitarla, la tienda abierta vuelve a pedir contraseña", () => {
    vi.stubEnv("TIENDA_ABIERTA", "si");
    vi.stubEnv("ADMIN_SIN_CLAVE", undefined);

    expect(panelSinClave()).toBe(false);
  });

  it("no se enciende sola con cualquier cosa escrita dentro", () => {
    vi.stubEnv("TIENDA_ABIERTA", "si");

    for (const valor of ["", " ", "no", "true", "1", "sip", "nunca"]) {
      vi.stubEnv("ADMIN_SIN_CLAVE", valor);
      expect(panelSinClave()).toBe(false);
    }
  });
});

/**
 * La pantalla de entrada que se quedó abierta.
 *
 * Pasó de verdad: un móvil con la pantalla vieja cargada desde antes de
 * quitar la contraseña. El formulario seguía ahí, y respondía «Contraseña
 * incorrecta» a todo, porque ya no había ninguna correcta. Quitar una
 * puerta no basta si el portero sigue en su sitio.
 */
describe("el formulario viejo de entrada", () => {
  it("deja pasar sin mirar la contraseña cuando no hay cerradura", async () => {
    vi.stubEnv("ADMIN_SIN_CLAVE", "si");

    await expect(entrarComoAdmin("lo que sea")).resolves.toEqual({ ok: true });
    await expect(entrarComoAdmin("")).resolves.toEqual({ ok: true });
  });

  it("y sigue comprobándola cuando sí la hay", async () => {
    vi.stubEnv("TIENDA_ABIERTA", "si");
    vi.stubEnv("ADMIN_SIN_CLAVE", "");
    vi.stubEnv("ADMIN_CLAVE_HUELLA", "");
    vi.stubEnv("ADMIN_SESION_SECRETO", "");

    const resultado = await entrarComoAdmin("lo que sea");
    expect(resultado.ok).toBe(false);
  });
});

/**
 * La tienda publicada (NODE_ENV=production) pide siempre la contraseña.
 *
 * Revisión del 29-11-2026: producción tenía ADMIN_SIN_CLAVE=si y el panel,
 * con el botón de devolver dinero, estaba abierto a cualquiera.
 */
describe("en producción", () => {
  it("ignora ADMIN_SIN_CLAVE", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_SIN_CLAVE", "si");
    expect(panelSinClave()).toBe(false);
  });

  it("y tampoco se abre por estar la tienda cerrada", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_SIN_CLAVE", undefined);
    vi.stubEnv("TIENDA_ABIERTA", undefined);
    expect(panelSinClave()).toBe(false);
  });

  it("no deja entrar sin contraseña configurada", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_SIN_CLAVE", "si");
    vi.stubEnv("ADMIN_CLAVE_HUELLA", "");
    vi.stubEnv("ADMIN_SESION_SECRETO", "");
    await expect(haySesionAdmin()).resolves.toBe(false);
    const resultado = await entrarComoAdmin("lo que sea");
    expect(resultado.ok).toBe(false);
  });
});
