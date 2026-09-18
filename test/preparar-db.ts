import { execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { RUTA_DB_PRUEBAS, URL_DB_PRUEBAS } from "./rutas.mts";

/**
 * Deja lista una base de datos vacía antes de correr las pruebas.
 *
 * Se borra el archivo y se vuelve a crear con `prisma db push`: empezar
 * siempre de cero es lo que hace que una prueba no dependa de lo que dejó
 * la anterior. El archivo vive en test/.tmp, fuera de git y lejos de la
 * base de datos de desarrollo.
 */
export default function preparar() {
  mkdirSync(path.dirname(RUTA_DB_PRUEBAS), { recursive: true });
  rmSync(RUTA_DB_PRUEBAS, { force: true });

  // Se lanza a través del intérprete de comandos porque en Windows el
  // ejecutable es npx.cmd y node se niega a arrancarlo de otra forma. La
  // orden es fija: aquí no entra nada escrito por nadie.
  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: URL_DB_PRUEBAS },
    stdio: "ignore",
  });
}
