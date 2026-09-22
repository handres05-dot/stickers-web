import path from "node:path";

// Las pruebas que tocan base de datos usan un archivo SQLite aparte, que se
// borra y se vuelve a crear en cada ejecución. Así nunca pueden estropear
// la base de datos de desarrollo (prisma/dev.db).
export const RUTA_DB_PRUEBAS = path.join(process.cwd(), "test", ".tmp", "pruebas.db");

export const URL_DB_PRUEBAS = `file:${RUTA_DB_PRUEBAS.split(path.sep).join("/")}`;
