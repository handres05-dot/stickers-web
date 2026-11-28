import { describe, expect, it } from "vitest";
import { urlPieza, yaSinFondo } from "./urls";

const base = { anchoMm: 40, altoMm: 40, ladoPx: 400 };

describe("urlPieza y el recorte de fondo", () => {
  it("pide el recorte a Cloudinary para una imagen normal", () => {
    expect(urlPieza("nube", "disenos/gato", { ...base, sinFondo: true })).toContain(
      "e_background_removal",
    );
  });

  it("no lo vuelve a pedir si el recorte ya se hizo en el navegador", () => {
    expect(yaSinFondo("recortes/gato")).toBe(true);
    expect(urlPieza("nube", "recortes/gato", { ...base, sinFondo: true })).not.toContain(
      "e_background_removal",
    );
  });

  it("solo cuenta la carpeta del principio", () => {
    expect(yaSinFondo("disenos/recortes/gato")).toBe(false);
  });
});
