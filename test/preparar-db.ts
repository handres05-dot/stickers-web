import { execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { RUTA_DB_PRUEBAS, URL_DB_PRUEBAS } from "./rutas.mts";

/**
 * Deja lista una base de datos vacía antes de correr las pruebas.
 *
 * El archivo vive en test/.tmp, fuera de git y lejos de la base de datos de
 * desarrollo, así que las pruebas nunca pueden estropear prisma/dev.db.
 *
 * Se borra el archivo **y además se vacían las tablas**. Lo segundo parece
 * redundante y no lo es: en Windows, borrar un archivo que el proceso anterior
 * todavía tiene abierto puede quedarse en un borrado a medias, y entonces
 * `prisma db push` se encuentra la base ya existente con el esquema correcto,
 * no hace nada, y la tanda arranca con las filas de la ejecución anterior.
 *
 * Eso hacía fallar una de cada seis ejecuciones seguidas, y siempre con
 * errores que despistaban: pliegos de la vuelta anterior impedían borrar los
 * materiales, y a partir de ahí caían en cadena las pruebas que venían
 * después. Vaciar las tablas no depende de que el borrado haya funcionado.
 */
export default async function preparar() {
  mkdirSync(path.dirname(RUTA_DB_PRUEBAS), { recursive: true });
  rmSync(RUTA_DB_PRUEBAS, { force: true });

  // Se lanza a través del intérprete de comandos porque en Windows el
  // ejecutable es npx.cmd y node se niega a arrancarlo de otra forma. La
  // orden es fija: aquí no entra nada escrito por nadie.
  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: URL_DB_PRUEBAS },
    stdio: "ignore",
  });

  const db = new PrismaClient({ datasources: { db: { url: URL_DB_PRUEBAS } } });
  try {
    // De hijos a padres: así ninguna clave ajena se queda apuntando al vacío.
    await db.disenoEnPliego.deleteMany();
    await db.pliego.deleteMany();
    await db.envio.deleteMany();
    await db.puntoDeRecogida.deleteMany();
    await db.pedido.deleteMany();
    await db.acabado.deleteMany();
    await db.usuario.deleteMany();
    await db.metodoEnvio.deleteMany();
    await db.codigoPostal.deleteMany();
    await db.ajustes.deleteMany();
  } finally {
    await db.$disconnect();
  }
}
