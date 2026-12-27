// Cloudinary hace el recorte de fondo con IA en diferido. La primera vez que
// se pide una imagen con `e_background_removal` contesta 423 («todavía lo
// estoy preparando») y la imagen sale unos segundos después en la misma
// dirección. Antes ese 423 se tomaba por un error: «Sin fondo», «Sin
// márgenes» y el PDF de impresión fallaban la primera vez y funcionaban al
// repetir. Aquí se espera y se vuelve a pedir.

/** Lo que contesta Cloudinary mientras prepara una transformación diferida. */
export const EN_PREPARACION = 423;

export type OpcionesEspera = {
  /** Tiempo total que se espera, contando todos los intentos. */
  plazoMs?: number;
  /**
   * Cuando solo interesa saber si la imagen ya está lista, se suelta el
   * cuerpo de la respuesta en vez de dejarlo colgando.
   *
   * Sin esto el servidor se bajaba el PNG entero de 1.500 px en cada clic
   * de herramienta para mirar únicamente el código de estado: tráfico
   * pagado dos veces y una conexión que no se liberaba.
   */
  soloComprobar?: boolean;
  /** Pausa entre un intento y el siguiente. */
  pausaMs?: number;
  /** Para las pruebas. */
  pedir?: typeof fetch;
  dormir?: (ms: number) => Promise<void>;
  ahora?: () => number;
};

const dormirDeVerdad = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Pide la URL y, mientras Cloudinary diga que la está preparando, espera y
 * vuelve a pedirla. Devuelve la primera respuesta que no sea un 423, o la
 * última si se acaba el plazo. Lanza si la red falla o se pasa el tiempo.
 */
export async function pedirCuandoEsteLista(
  url: string,
  {
    plazoMs = 20_000,
    pausaMs = 1_500,
    pedir = fetch,
    dormir = dormirDeVerdad,
    ahora = Date.now,
    soloComprobar = false,
  }: OpcionesEspera = {},
): Promise<Response> {
  const limite = ahora() + plazoMs;

  for (;;) {
    const queda = Math.max(1, limite - ahora());
    const respuesta = await pedir(url, { method: "GET", signal: AbortSignal.timeout(queda) });
    if (respuesta.status !== EN_PREPARACION) {
      if (soloComprobar) await respuesta.body?.cancel().catch(() => {});
      return respuesta;
    }

    // Se suelta la respuesta para no dejar la conexión ocupada.
    await respuesta.body?.cancel().catch(() => {});
    if (ahora() + pausaMs >= limite) return respuesta;
    await dormir(pausaMs);
  }
}
