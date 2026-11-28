import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { MENSAJES_TRADUCIDOS, errorEnIdioma } from "./errores";
import { LARGO_MAXIMO_NOTA } from "@/lib/piezas/limites";

/** Todos los .ts de una carpeta, sin pruebas. */
function archivos(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return ruta.endsWith(".ts") && !ruta.endsWith(".test.ts") ? [ruta] : [];
  });
}

/** Los mensajes para el cliente escritos en el código, tal cual. */
function mensajesDelCodigo(): string[] {
  const mensajes: string[] = [];
  const patrones = [
    /new ErrorDeCliente\(\s*(["`])([^"`]+)\1/g,
    /enSuIdioma\(\s*"([^"]+)"/g,
    /mensajeParaCliente\(\s*error,\s*"([^"]+)"/g,
  ];
  for (const ruta of [...archivos("lib"), ...archivos("app")]) {
    if (ruta.includes("admin")) continue;
    const texto = readFileSync(ruta, "utf8");
    for (const patron of patrones) {
      for (const m of texto.matchAll(patron)) {
        const mensaje = m[m.length - 1].replace("${LARGO_MAXIMO_NOTA}", String(LARGO_MAXIMO_NOTA));
        mensajes.push(mensaje);
      }
    }
  }
  return mensajes;
}

describe("errores en catalán", () => {
  it("cada mensaje para el cliente tiene su versión en catalán", () => {
    const mensajes = mensajesDelCodigo();
    expect(mensajes.length).toBeGreaterThan(20);
    const sinTraducir = mensajes.filter((m) => !MENSAJES_TRADUCIDOS.has(m));
    expect(sinTraducir).toEqual([]);
  });

  it("en castellano sale tal cual, y uno desconocido no se rompe", () => {
    expect(errorEnIdioma("El archivo está vacío.", "es")).toBe("El archivo está vacío.");
    expect(errorEnIdioma("El archivo está vacío.", "ca")).toBe("El fitxer és buit.");
    expect(errorEnIdioma("Otra cosa", "ca")).toBe("Otra cosa");
  });
});
