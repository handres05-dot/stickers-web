import { createInterface, type Interface } from "node:readline";
import { randomBytes } from "node:crypto";
import { crearHuella } from "../lib/admin/clave";

/**
 * Prepara el acceso al panel: pregunta una contraseña, calcula su huella y
 * escribe en pantalla las dos líneas que hay que pegar en `.env`.
 *
 * La contraseña **no se guarda en ningún sitio** ni sale de este ordenador:
 * de aquí solo sale su huella, que no se puede deshacer. Mientras se
 * escribe, en pantalla aparecen asteriscos.
 *
 * Se ejecuta con:  npm run admin:clave
 */

const LARGO_MINIMO = 12;

async function main() {
  console.log("\n  Contraseña del panel de administración");
  console.log("  ──────────────────────────────────────");
  console.log(`  Al menos ${LARGO_MINIMO} caracteres. No se guarda: solo se calcula su huella.\n`);

  const clave = await preguntarOculta("  Contraseña: ");
  if (clave.length < LARGO_MINIMO) {
    console.error(`\n  Demasiado corta: hacen falta ${LARGO_MINIMO} caracteres o más.\n`);
    process.exit(1);
  }

  const repetida = await preguntarOculta("  Repítela:   ");
  if (clave !== repetida) {
    console.error("\n  Las dos no coinciden. Vuelve a empezar.\n");
    process.exit(1);
  }

  const huella = await crearHuella(clave);
  const secreto = randomBytes(32).toString("base64url");

  console.log("\n  Listo. Pega estas dos líneas en tu archivo .env:\n");
  console.log(`ADMIN_CLAVE_HUELLA="${huella}"`);
  console.log(`ADMIN_SESION_SECRETO="${secreto}"`);
  console.log(
    "\n  El .env no se sube a git, así que esto se queda en tu ordenador.\n" +
      "  Si cambias el secreto, las sesiones abiertas se cierran solas.\n",
  );
}

/** Pregunta sin que la contraseña quede escrita en la pantalla. */
function preguntarOculta(pregunta: string): Promise<string> {
  return new Promise((resolve) => {
    const lector = createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    // readline escribe en pantalla cada tecla; se sustituye por asteriscos
    // para que la contraseña no quede a la vista de quien pase por detrás
    // ni en el historial visible de la terminal.
    let empezado = false;
    (lector as Interface & { _writeToOutput: (texto: string) => void })._writeToOutput = (
      texto,
    ) => {
      if (!empezado) {
        process.stdout.write(pregunta);
        empezado = true;
        return;
      }
      if (texto.includes(pregunta)) return;
      process.stdout.write("*");
    };

    lector.question(pregunta, (respuesta) => {
      lector.close();
      process.stdout.write("\n");
      resolve(respuesta);
    });
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
