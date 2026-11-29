import { describe, expect, it, vi } from "vitest";
import { EN_PREPARACION, pedirCuandoEsteLista } from "./esperar";

function reloj() {
  let t = 0;
  return { ahora: () => t, dormir: async (ms: number) => void (t += ms) };
}

describe("pedirCuandoEsteLista", () => {
  it("si Cloudinary dice que lo está preparando, espera y vuelve a pedir", async () => {
    const pedir = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: EN_PREPARACION }))
      .mockResolvedValueOnce(new Response(null, { status: EN_PREPARACION }))
      .mockResolvedValueOnce(new Response("png", { status: 200 }));

    const r = await pedirCuandoEsteLista("https://x", { pedir, ...reloj() });

    expect(r.status).toBe(200);
    expect(pedir).toHaveBeenCalledTimes(3);
  });

  it("un error de verdad no se repite", async () => {
    const pedir = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
    const r = await pedirCuandoEsteLista("https://x", { pedir, ...reloj() });
    expect(r.status).toBe(404);
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it("no espera para siempre: al acabarse el plazo devuelve el último 423", async () => {
    const pedir = vi.fn().mockImplementation(async () => new Response(null, { status: EN_PREPARACION }));
    const r = await pedirCuandoEsteLista("https://x", { pedir, plazoMs: 10_000, pausaMs: 1_500, ...reloj() });
    expect(r.status).toBe(EN_PREPARACION);
    expect(pedir.mock.calls.length).toBeLessThanOrEqual(8);
  });
});
