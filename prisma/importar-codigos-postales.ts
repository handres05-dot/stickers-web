import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { nombreLegible, provinciaDeMunicipioIne } from "../lib/shipping/espana";

/**
 * Carga los municipios de España por código postal (FR-016c).
 *
 * Los datos son del INE y viven en prisma/datos (ver FUENTE.md ahí mismo).
 * Se ejecuta con `npm run db:codigos-postales`, y se puede repetir: borra
 * lo que hubiera y vuelve a cargar, que es lo que hace falta cuando el INE
 * publica una edición nueva.
 */

const db = new PrismaClient();
const RUTA = path.join(process.cwd(), "prisma", "datos", "codigos-postales-ine.csv");
const POR_TANDA = 2000;

async function main() {
  const filas = leerCsv(readFileSync(RUTA, "utf8"));
  console.log(`Leídas ${filas.length} filas del callejero del INE.`);

  const registros = [];
  const descartadas: string[] = [];

  for (const [codigo, municipioId, nombre] of filas) {
    const provincia = provinciaDeMunicipioIne(municipioId);
    if (!/^\d{5}$/.test(codigo) || !provincia) {
      descartadas.push(`${codigo} / ${municipioId}`);
      continue;
    }

    registros.push({
      codigo,
      municipioId,
      municipio: nombreLegible(nombre),
      provincia,
    });
  }

  await db.codigoPostal.deleteMany();

  // De dos mil en dos mil: SQLite tiene un tope de parámetros por consulta
  // y catorce mil filas de golpe lo revientan.
  for (let i = 0; i < registros.length; i += POR_TANDA) {
    await db.codigoPostal.createMany({ data: registros.slice(i, i + POR_TANDA) });
  }

  const guardados = await db.codigoPostal.count();
  const codigos = await db.codigoPostal.findMany({
    distinct: ["codigo"],
    select: { codigo: true },
  });

  console.log(`Guardados ${guardados} pares, ${codigos.length} códigos postales distintos.`);
  if (descartadas.length > 0) {
    console.log(`Descartadas ${descartadas.length}: ${descartadas.slice(0, 5).join(", ")}…`);
  }

  await db.$disconnect();
}

/**
 * Lector de CSV mínimo, con comillas.
 *
 * Hace falta porque el INE escribe los artículos al final y entonces el
 * nombre lleva una coma dentro: `02110,02035,"Gineta, La"`. Partir por
 * comas a secas rompería mil filas.
 */
function leerCsv(texto: string): string[][] {
  const filas: string[][] = [];

  for (const linea of texto.split(/\r?\n/).slice(1)) {
    if (linea.trim().length === 0) continue;

    const campos: string[] = [];
    let actual = "";
    let entreComillas = false;

    for (const caracter of linea) {
      if (caracter === '"') {
        entreComillas = !entreComillas;
      } else if (caracter === "," && !entreComillas) {
        campos.push(actual.trim());
        actual = "";
      } else {
        actual += caracter;
      }
    }
    campos.push(actual.trim());

    if (campos.length >= 3) filas.push(campos);
  }

  return filas;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
