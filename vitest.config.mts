import { defineConfig } from "vitest/config";
import { URL_DB_PRUEBAS } from "./test/rutas.mts";

export default defineConfig({
  resolve: {
    // El mismo atajo "@/..." que usa Next, para que las pruebas importen
    // los módulos igual que lo hace la aplicación.
    alias: { "@": process.cwd() },
  },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
    globalSetup: ["./test/preparar-db.ts"],
    env: { DATABASE_URL: URL_DB_PRUEBAS },
    // Las pruebas de propiedades lanzan cientos de casos: 5 s se quedan
    // cortos en un portátil cargado y fallarían sin que nada esté roto.
    testTimeout: 30_000,
  },
});
