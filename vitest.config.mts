import { defineConfig } from "vitest/config";
import { URL_DB_PRUEBAS } from "./test/rutas.mts";

export default defineConfig({
  resolve: {
    // El mismo atajo "@/..." que usa Next, para que las pruebas importen
    // los módulos igual que lo hace la aplicación.
    alias: { "@": process.cwd() },
  },
  test: {
    // Las de `lib` son casi todas, pero una ruta del panel también se
    // puede probar: la descarga de los archivos de un pedido vive en
    // `app/` y lleva la cerradura dentro.
    include: ["lib/**/*.test.ts", "app/**/*.test.ts"],
    environment: "node",
    globalSetup: ["./test/preparar-db.ts"],
    /**
     * Las pruebas parten siempre del mismo sitio, pase lo que pase en el
     * `.env` de quien las lance.
     *
     * Las de Stripe van vacías a propósito: en cuanto alguien configuró el
     * cobro de verdad en su máquina, la prueba del atajo de "completar sin
     * pagar" empezó a fallar, porque ese atajo se apaga solo cuando hay
     * pasarela. La prueba estaba bien; lo que estaba mal era que el
     * resultado dependiera de la máquina. La que necesita una pasarela
     * configurada se la pone ella misma con `vi.stubEnv`.
     */
    env: {
      DATABASE_URL: URL_DB_PRUEBAS,
      STRIPE_CLAVE_SECRETA: "",
      STRIPE_SECRETO_WEBHOOK: "",
      // Y el interruptor de cobrar de mentira: si el dueño lo deja puesto
      // en su máquina, las pruebas del cobro real dejarían de probar nada.
      PAGO_SIMULADO: "",
      // Por el mismo motivo: si alguien abre su tienda o deja el panel sin
      // contraseña en su máquina, las pruebas de la cerradura tienen que
      // seguir diciendo lo mismo. Las que necesitan otro valor se lo ponen
      // ellas con `vi.stubEnv`.
      TIENDA_ABIERTA: "",
      ADMIN_SIN_CLAVE: "",
    },
    // Las pruebas de propiedades lanzan cientos de casos: 5 s se quedan
    // cortos en un portátil cargado y fallarían sin que nada esté roto.
    testTimeout: 30_000,
    /**
     * Los archivos corren de uno en uno.
     *
     * Las pruebas que tocan base de datos empiezan vaciándola, y todas
     * comparten el mismo archivo SQLite: en paralelo se borraban los datos
     * unas a otras y fallaban sin que nada estuviera roto. Toda la tanda
     * tarda unos segundos, así que no compensa la complicación de darle a
     * cada archivo su propia base de datos.
     */
    fileParallelism: false,
  },
});
