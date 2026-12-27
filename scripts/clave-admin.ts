import { randomBytes } from "node:crypto";
import { crearHuella, LARGO_MINIMO_CLAVE } from "../lib/admin/clave";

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



const FIN_DE_LINEA = /\r\n|\n|\r/;
const CTRL_C = "";
const CTRL_D = "";
const BORRAR = /[]/;

async function main() {
  console.log("\n  Contraseña del panel de administración");
  console.log("  ──────────────────────────────────────");
  console.log(`  Al menos ${LARGO_MINIMO_CLAVE} caracteres. No se guarda: solo se calcula su huella.\n`);

  const clave = await preguntarOculta("  Contraseña: ");
  const repetida = await preguntarOculta("  Repítela:   ");
  process.stdin.pause();

  if (clave.length < LARGO_MINIMO_CLAVE) {
    console.error(`\n  Demasiado corta: hacen falta ${LARGO_MINIMO_CLAVE} caracteres o más.\n`);
    process.exit(1);
  }
  if (clave !== repetida) {
    console.error("\n  Las dos no coinciden. Vuelve a empezar.\n");
    process.exit(1);
  }

  const huella = await crearHuella(clave);
  const secreto = randomBytes(32).toString("base64url");

  console.log("\n  Listo. Pega estas dos líneas al final de tu archivo .env:\n");
  console.log(`ADMIN_CLAVE_HUELLA="${huella}"`);
  console.log(`ADMIN_SESION_SECRETO="${secreto}"`);
  console.log(
    "\n  Guarda el archivo y reinicia el servidor.\n" +
      "  El .env no se sube a git, así que esto se queda en tu ordenador.\n",
  );
}

/**
 * Lo que se teclea, sin que quede escrito en pantalla.
 *
 * Se lee el teclado directamente en vez de usar `readline`: readline en
 * modo terminal se quedaba esperando en la segunda pregunta, y una orden
 * que se cuelga a la mitad es peor que no tenerla.
 */

// Lo recibido que aún no se ha consumido. Cuando la entrada viene de una
// tubería, las dos contraseñas pueden llegar juntas en el mismo trozo.
let sinConsumir = "";

function preguntarOculta(pregunta: string): Promise<string> {
  process.stdout.write(pregunta);

  // Puede que la línea ya hubiera llegado en la lectura anterior.
  const yaEstaba = tomarLinea();
  if (yaEstaba !== null) {
    process.stdout.write("\n");
    return Promise.resolve(yaEstaba);
  }

  const entrada = process.stdin;
  const esTeclado = Boolean(entrada.isTTY);

  return new Promise((resolve) => {
    if (esTeclado) entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding("utf8");

    const alRecibir = (trozo: string) => {
      for (const caracter of trozo) {
        // Ctrl+C: salir sin dejar la terminal en modo raro.
        if (caracter === CTRL_C) {
          if (esTeclado) entrada.setRawMode(false);
          process.stdout.write("\n");
          process.exit(130);
        }

        if (BORRAR.test(caracter)) {
          if (sinConsumir.length > 0 && !FIN_DE_LINEA.test(sinConsumir.slice(-1))) {
            sinConsumir = sinConsumir.slice(0, -1);
            if (esTeclado) process.stdout.write("\b \b");
          }
          continue;
        }

        // Ctrl+D cuenta como fin de línea.
        sinConsumir += caracter === CTRL_D ? "\n" : caracter;
        if (esTeclado && caracter !== CTRL_D && !FIN_DE_LINEA.test(caracter)) {
          process.stdout.write("*");
        }
      }

      const linea = tomarLinea();
      if (linea === null) return;

      entrada.off("data", alRecibir);
      if (esTeclado) entrada.setRawMode(false);
      entrada.pause();
      process.stdout.write("\n");
      resolve(linea);
    };

    entrada.on("data", alRecibir);
  });
}

/** La primera línea completa que haya en lo recibido, si la hay. */
function tomarLinea(): string | null {
  const encontrado = sinConsumir.match(FIN_DE_LINEA);
  if (!encontrado || encontrado.index === undefined) return null;

  const linea = sinConsumir.slice(0, encontrado.index);
  sinConsumir = sinConsumir.slice(encontrado.index + encontrado[0].length);
  return linea;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
