import { describe, expect, it } from "vitest";
import { publicIdValido } from "./publicId";

describe("el identificador de una imagen", () => {
  it("acepta lo que pone Cloudinary en nuestras tres carpetas", () => {
    expect(publicIdValido("disenos/abc123XYZ")).toBe(true);
    expect(publicIdValido("retoques/con-guion_y_bajo")).toBe(true);
    expect(publicIdValido("recortes/x")).toBe(true);
  });

  it("no acepta transformaciones coladas dentro", () => {
    // Esto es lo que impide pedir renders inventados, que se pagan.
    expect(publicIdValido("w_8000,h_8000/e_background_removal/disenos/x")).toBe(false);
    expect(publicIdValido("disenos/x/e_background_removal:fineedges_y")).toBe(false);
  });

  it("no acepta salirse de la carpeta ni carpetas que no son nuestras", () => {
    expect(publicIdValido("disenos/../otra/x")).toBe(false);
    expect(publicIdValido("../../otracuenta/image/upload/x")).toBe(false);
    expect(publicIdValido("inventada/x")).toBe(false);
    expect(publicIdValido("disenos")).toBe(false);
    expect(publicIdValido("")).toBe(false);
  });
});
