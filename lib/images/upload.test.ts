import { describe, expect, it } from "vitest";
import {
  asegurarMedidas,
  formatoDeLosBytes,
  medidasDePng,
  validarArchivo,
} from "./upload";

/** Un PNG de mentira: la firma y una cabecera IHDR con las medidas dadas. */
function cabeceraPng(ancho: number, alto: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const vista = new DataView(bytes.buffer);
  vista.setUint32(16, ancho);
  vista.setUint32(20, alto);
  return bytes;
}

describe("qué es de verdad el archivo que suben", () => {
  it("reconoce los tres formatos por sus primeros bytes", () => {
    expect(formatoDeLosBytes(cabeceraPng(10, 10))).toBe("png");
    expect(formatoDeLosBytes(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("jpeg");

    const webp = new Uint8Array(12);
    webp.set([0x52, 0x49, 0x46, 0x46], 0);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    expect(formatoDeLosBytes(webp)).toBe("webp");
  });

  it("no se cree el tipo que dice el navegador", () => {
    // Un PDF disfrazado de PNG: el `type` lo elige quien lo manda.
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(formatoDeLosBytes(pdf)).toBeNull();
    // Y el control de antes, el del tipo declarado, sí lo dejaba pasar.
    expect(() => validarArchivo({ type: "image/png", size: 1000 })).not.toThrow();
  });
});

describe("el tope de píxeles", () => {
  it("lee las medidas de la cabecera sin abrir la imagen", () => {
    expect(medidasDePng(cabeceraPng(2480, 3508))).toEqual({ ancho: 2480, alto: 3508 });
  });

  it("deja pasar un A4 a 300 ppp", () => {
    expect(() => asegurarMedidas(2480, 3508)).not.toThrow();
  });

  it("para la imagen que tumbaría el servidor", () => {
    // 20.000 × 20.000 son 1,6 GB al abrirla, y el contenedor tiene 512 MiB.
    expect(() => asegurarMedidas(20_000, 20_000)).toThrow();
    expect(() => asegurarMedidas(0, 100)).toThrow();
  });
});
