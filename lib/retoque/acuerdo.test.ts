import { describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { siluetaDeCorte } from "@/lib/production/pdf";
import { LADO_AVISO_PX, avisoDeTroquel } from "./aviso";

/**
 * El aviso del editor y el corte de producción tienen que decir lo mismo.
 *
 * Son dos cuentas separadas: una corre en el navegador mientras el cliente
 * borra y la otra en el servidor al generar el PDF. Si se separan, el
 * cliente ve un aviso que no se cumple, o —mucho peor— no ve ninguno y
 * recibe un sticker cuadrado. Esta prueba es el amarre entre las dos.
 *
 * Producción trabaja sobre el PNG a 250 ppp; el editor, sobre una copia
 * reducida. La reducción es deliberada (ver `LADO_AVISO_PX`), así que lo
 * que se comprueba aquí es que la diferencia de tamaño no cambia el
 * veredicto en casos que el plóter sabe distinguir.
 */

const LADO_PRODUCCION_PX = 390; // 40 mm a 250 ppp, menos la sangre de corte.

/** Un PNG con las manchas que se le digan, sobre fondo transparente. */
function png(lado: number, manchas: { x: number; y: number; r: number }[]): ArrayBuffer {
  const imagen = new PNG({ width: lado, height: lado });

  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const i = (y * lado + x) * 4;
      const dentro = manchas.some((m) => Math.hypot(x - m.x, y - m.y) <= m.r);
      imagen.data[i] = 40;
      imagen.data[i + 1] = 90;
      imagen.data[i + 2] = 200;
      imagen.data[i + 3] = dentro ? 255 : 0;
    }
  }

  const bytes = PNG.sync.write(imagen);
  const copia = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copia).set(bytes);
  return copia;
}

/** Los mismos píxeles que vería el editor: el PNG, en pequeño. */
function comoLoVeElEditor(
  lado: number,
  manchas: { x: number; y: number; r: number }[],
): { rgba: Uint8Array; lado: number } {
  const escala = LADO_AVISO_PX / lado;
  const chico = Math.round(lado * escala);
  const rgba = new Uint8Array(chico * chico * 4);

  for (let y = 0; y < chico; y++) {
    for (let x = 0; x < chico; x++) {
      const i = (y * chico + x) * 4;
      const dentro = manchas.some(
        (m) => Math.hypot(x / escala - m.x, y / escala - m.y) <= m.r,
      );
      rgba[i + 3] = dentro ? 255 : 0;
    }
  }

  return { rgba, lado: chico };
}

/** ¿Sale silueta o sale cuadrado? Preguntado a los dos lados. */
function veredictos(manchas: { x: number; y: number; r: number }[], mm = 40) {
  const corte = siluetaDeCorte(png(LADO_PRODUCCION_PX, manchas), mm, mm);
  const chico = comoLoVeElEditor(LADO_PRODUCCION_PX, manchas);
  const aviso = avisoDeTroquel(chico.rgba, chico.lado, chico.lado, mm, mm);

  return {
    produccionCorta: corte.tipo,
    editorAvisa: aviso !== null,
    motivo: corte.tipo === "rectangulo" ? corte.motivo : null,
  };
}

const CENTRO = LADO_PRODUCCION_PX / 2;

describe("stickers sueltos: el perforado va por fuera del medio corte", () => {
  it("deja alrededor el borde de papel, a cada lado", () => {
    const mm = 40;
    const corte = siluetaDeCorte(png(LADO_PRODUCCION_PX, [{ x: CENTRO, y: CENTRO, r: 120 }]), mm, mm);
    if (corte.tipo !== "silueta") throw new Error("debería salir silueta");

    const ancho = (puntos: { x: number }[]) =>
      Math.max(...puntos.map((p) => p.x)) - Math.min(...puntos.map((p) => p.x));
    // 1,5 mm de papel por cada lado: el perforado es 3 mm más ancho.
    expect(ancho(corte.exterior) - ancho(corte.puntos)).toBeCloseTo(3, 0);
  });
});

describe("el editor avisa de lo mismo que hace producción", () => {
  it("un dibujo de una pieza: silueta, y sin aviso", () => {
    const resultado = veredictos([{ x: CENTRO, y: CENTRO, r: 120 }]);

    expect(resultado.produccionCorta).toBe("silueta");
    expect(resultado.editorAvisa).toBe(false);
  });

  // El caso que justifica toda la función: el cliente borra por el medio,
  // producción se rinde y corta un cuadrado. Tiene que estar avisado.
  it("dos trozos separados: cuadrado, y con aviso", () => {
    const resultado = veredictos([
      { x: CENTRO - 110, y: CENTRO, r: 60 },
      { x: CENTRO + 110, y: CENTRO, r: 60 },
    ]);

    expect(resultado.produccionCorta).toBe("rectangulo");
    expect(resultado.motivo).toContain("trozos separados");
    expect(resultado.editorAvisa).toBe(true);
  });

  // Y el reverso: el milímetro de separación del corte une lo que está
  // casi tocándose, así que aquí no hay nada que avisar. Si el editor
  // avisara igual, se volvería un pesado al que nadie hace caso.
  it("dos trozos casi pegados: silueta, y sin aviso", () => {
    const resultado = veredictos([
      { x: CENTRO - 60, y: CENTRO, r: 58 },
      { x: CENTRO + 60, y: CENTRO, r: 58 },
    ]);

    expect(resultado.produccionCorta).toBe("silueta");
    expect(resultado.editorAvisa).toBe(false);
  });

  it("nada que cortar: cuadrado, y con aviso", () => {
    const resultado = veredictos([]);

    expect(resultado.produccionCorta).toBe("rectangulo");
    expect(resultado.editorAvisa).toBe(true);
  });
});
