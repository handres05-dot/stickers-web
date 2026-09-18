import { describe, expect, it } from "vitest";
import { crearHuella, verificarClave } from "./clave";

const CLAVE = "una-clave-larga-de-prueba-2026";

describe("huella de la contraseña del administrador", () => {
  it("reconoce la contraseña correcta", async () => {
    const huella = await crearHuella(CLAVE);
    expect(await verificarClave(CLAVE, huella)).toBe(true);
  });

  it("rechaza cualquier otra", async () => {
    const huella = await crearHuella(CLAVE);
    expect(await verificarClave("otra-cosa", huella)).toBe(false);
    expect(await verificarClave(CLAVE + " ", huella)).toBe(false);
    expect(await verificarClave("", huella)).toBe(false);
  });

  // Con sal, dos huellas de la misma contraseña salen distintas. Sin ella,
  // ver dos huellas iguales delataría que dos cuentas comparten clave, y
  // una tabla precalculada las abriría las dos de golpe.
  it("nunca genera dos huellas iguales de la misma contraseña", async () => {
    const primera = await crearHuella(CLAVE);
    const segunda = await crearHuella(CLAVE);

    expect(primera).not.toBe(segunda);
    expect(await verificarClave(CLAVE, primera)).toBe(true);
    expect(await verificarClave(CLAVE, segunda)).toBe(true);
  });

  it("de la huella no se puede leer la contraseña", async () => {
    const huella = await crearHuella(CLAVE);
    expect(huella).not.toContain(CLAVE);
  });

  /**
   * La huella vive en `.env`, y el cargador de variables de Next trata cada
   * `$` como el principio de otra variable: con `$` de separador, la huella
   * llegaba mutilada al programa y la contraseña correcta se rechazaba.
   * Esta prueba está para que no vuelva a colarse.
   */
  it("no lleva ningún $, que el archivo .env se lo comería", async () => {
    expect(await crearHuella(CLAVE)).not.toContain("$");
  });

  // Una huella rota es un error de configuración, no una razón para dejar
  // pasar a nadie: se contesta que no y se sigue.
  it("dice que no ante una huella con mala forma, en vez de reventar", async () => {
    for (const rota of ["", "scrypt.1", "no-es-una-huella", "scrypt.x.y.z.a.b"]) {
      expect(await verificarClave(CLAVE, rota)).toBe(false);
    }
  });
});
