import { describe, expect, it } from "vitest";
import { esMovil } from "./index";

describe("esMovil", () => {
  it("reconoce iPhone, Android e iPad disfrazado de Mac", () => {
    expect(esMovil({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" })).toBe(true);
    expect(esMovil({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)" })).toBe(true);
    expect(esMovil({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 })).toBe(true);
  });
  it("deja pasar ordenadores", () => {
    expect(esMovil({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 })).toBe(false);
    expect(esMovil({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" })).toBe(false);
  });
});
