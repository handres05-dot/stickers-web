// Pasos puros del quitafondos en el navegador: preparar los píxeles para la
// IA y convertir lo que devuelve en una transparencia de sticker. No tocan
// el DOM ni el modelo, así que se prueban sin navegador.

/** Lado del cuadrado que espera el modelo (ISNet general-use). */
export const LADO_MODELO = 1024;

/**
 * Píxeles RGBA → tensor plano [1, 3, lado, lado] que espera ISNet:
 * cada canal de 0..1 menos 0,5. Se reutiliza `destino` si llega, para no
 * pedir 12 MB de memoria nueva en cada imagen.
 */
export function prepararEntrada(
  rgba: Uint8ClampedArray,
  lado: number,
  destino?: Float32Array,
): Float32Array {
  const n = lado * lado;
  if (rgba.length !== n * 4) {
    throw new Error(`Se esperaban ${n * 4} valores RGBA y llegaron ${rgba.length}`);
  }
  const x = destino && destino.length === 3 * n ? destino : new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    x[i] = rgba[p] / 255 - 0.5;
    x[n + i] = rgba[p + 1] / 255 - 0.5;
    x[2 * n + i] = rgba[p + 2] / 255 - 0.5;
  }
  return x;
}

/**
 * Por debajo de este valor (0..1, tras normalizar) el píxel es fondo y
 * por encima del alto es dibujo. Entre los dos se deja un degradado corto,
 * que es lo que evita bordes dentados sin dejar halos medio transparentes:
 * un sticker se corta con cuchilla, así que cada punto está dentro o fuera.
 */
export const UMBRAL_FONDO = 0.3;
export const UMBRAL_DIBUJO = 0.6;

/**
 * Salida del modelo → transparencia de 0 a 255 por píxel.
 *
 * El modelo no devuelve siempre el mismo rango, así que primero se lleva a
 * 0..1 con su mínimo y su máximo, y después se aprietan los extremos con
 * los dos umbrales. Una salida plana (todo igual) se toma como "no hay
 * nada que recortar" y se deja la imagen entera.
 */
export function mascaraNitida(
  salida: ArrayLike<number>,
  umbralFondo = UMBRAL_FONDO,
  umbralDibujo = UMBRAL_DIBUJO,
): Uint8ClampedArray {
  const n = salida.length;
  const alfa = new Uint8ClampedArray(n);
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = salida[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!(max - min > 1e-6)) {
    alfa.fill(255);
    return alfa;
  }
  const escala = 1 / (max - min);
  const tramo = umbralDibujo - umbralFondo;
  for (let i = 0; i < n; i++) {
    const v = (salida[i] - min) * escala;
    alfa[i] = v <= umbralFondo ? 0 : v >= umbralDibujo ? 255 : ((v - umbralFondo) / tramo) * 255;
  }
  return alfa;
}

/** Cuánta parte de la imagen queda como dibujo (0..1). */
export function proporcionDibujo(alfa: ArrayLike<number>): number {
  if (alfa.length === 0) return 0;
  let suma = 0;
  for (let i = 0; i < alfa.length; i++) suma += alfa[i];
  return suma / (255 * alfa.length);
}

/**
 * Tamaño al que se guarda el recorte: el de la imagen original, salvo que
 * su lado largo pase de `ladoMax`. Así el PNG final no supera el límite de
 * subida aunque el cliente suba una foto enorme.
 */
export function medidaDeSalida(
  ancho: number,
  alto: number,
  ladoMax: number,
): { ancho: number; alto: number } {
  const largo = Math.max(ancho, alto);
  if (largo <= ladoMax) return { ancho, alto };
  const k = ladoMax / largo;
  return { ancho: Math.max(1, Math.round(ancho * k)), alto: Math.max(1, Math.round(alto * k)) };
}

/**
 * Rellena los huecos cerrados del dibujo: todo lo transparente que no
 * toca el borde de la imagen pasa a opaco.
 *
 * La IA a veces toma por fondo partes blancas del propio dibujo (la tripa
 * blanca de un gato sobre papel blanco). Si la zona está rodeada de dibujo
 * por todos lados no puede ser fondo, y en vinilo transparente se notaría.
 */
export function rellenarHuecos(alfa: Uint8ClampedArray, ancho: number, alto: number): Uint8ClampedArray {
  const n = ancho * alto;
  if (alfa.length !== n) throw new Error("La máscara no cuadra con sus medidas");
  const FONDO = 128;
  const fuera = new Uint8Array(n);
  const cola = new Int32Array(n);
  let cabeza = 0;
  let fin = 0;
  const meter = (i: number) => {
    if (!fuera[i] && alfa[i] < FONDO) {
      fuera[i] = 1;
      cola[fin++] = i;
    }
  };
  for (let x = 0; x < ancho; x++) {
    meter(x);
    meter((alto - 1) * ancho + x);
  }
  for (let y = 0; y < alto; y++) {
    meter(y * ancho);
    meter(y * ancho + ancho - 1);
  }
  while (cabeza < fin) {
    const i = cola[cabeza++];
    const x = i % ancho;
    if (x > 0) meter(i - 1);
    if (x < ancho - 1) meter(i + 1);
    if (i >= ancho) meter(i - ancho);
    if (i < n - ancho) meter(i + ancho);
  }
  const salida = new Uint8ClampedArray(alfa);
  for (let i = 0; i < n; i++) if (alfa[i] < FONDO && !fuera[i]) salida[i] = 255;
  return salida;
}
