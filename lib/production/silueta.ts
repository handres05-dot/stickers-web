/**
 * De una imagen recortada a un trazado de corte (FR-048).
 *
 * El plóter no entiende de píxeles: necesita un camino. Aquí se coge la
 * transparencia de la imagen —lo que queda después de quitarle el fondo— y
 * se convierte en un contorno cerrado que rodea el dibujo, un poco por
 * fuera para que la cuchilla no lo roce.
 *
 * Todo son funciones puras sobre rejillas de ceros y unos: sin PDF, sin
 * red y sin imágenes. Así se puede comprobar caso por caso, que es lo que
 * hace falta cuando un error acaba en una cuchilla cortando por donde no
 * debe.
 */

export type Mascara = {
  ancho: number;
  alto: number;
  /** 1 donde hay dibujo, 0 donde se ve a través. */
  datos: Uint8Array;
};

export type Punto = { x: number; y: number };

/** Opacidad a partir de la cual se considera que ahí hay dibujo. */
const UMBRAL_ALFA = 24;

/**
 * Separación entre el dibujo y el corte (FR-048).
 *
 * La cuchilla tiene una tolerancia de unas décimas y el papel se mueve un
 * poco al avanzar. Sin este margen, cualquier desvío se comería parte del
 * dibujo. Va **por dentro** del tamaño pedido, como el borde blanco: un
 * sticker de 40 mm mide 40 mm cortado, no 42.
 *
 * Vive aquí, y no junto al PDF, porque decide también si dos trozos del
 * dibujo quedan unidos o sueltos: el editor necesita el mismo número para
 * avisar de lo mismo (FR-031).
 */
export const SANGRE_DE_CORTE_MM = 1;

/**
 * Cuánto papel de soporte queda alrededor de cada sticker suelto.
 *
 * Es la distancia entre el medio corte (por la silueta, solo el vinilo) y
 * el corte perforado (atraviesa también el papel). Ese borde de papel es lo
 * que el cliente agarra para despegarlo, y donde quedan los puentecitos del
 * perforado, fuera del dibujo.
 */
export const BORDE_DE_PAPEL_MM = 1.5;

export function mascaraDeAlfa(
  rgba: Uint8Array | Uint8ClampedArray,
  ancho: number,
  alto: number,
  umbral = UMBRAL_ALFA,
): Mascara {
  const datos = new Uint8Array(ancho * alto);

  for (let i = 0; i < datos.length; i++) {
    datos[i] = rgba[i * 4 + 3] >= umbral ? 1 : 0;
  }

  return { ancho, alto, datos };
}

/**
 * La misma máscara, pero sin pasar de `maxLado` píxeles de lado.
 *
 * Trazar el corte sobre la imagen a 300 ppp cuesta memoria de verdad: un A4
 * son 8,7 millones de píxeles y cada paso del trazado reserva un array de
 * ese tamaño —`dilatar` uno de cuatro bytes por píxel—, varias veces por
 * pieza. Con 512 MiB de contenedor, un pedido de stickers grandes lo tira.
 *
 * Reducir no le quita precisión al corte donde importa: la cuchilla trabaja
 * con una tolerancia de dos décimas de milímetro, y a 2.000 px de lado un
 * A4 todavía da casi siete píxeles por milímetro. Los stickers pequeños
 * —los normales— no llegan a este tope y se trazan tal cual.
 *
 * El muestreo es por vecino más cercano a propósito: es una máscara de sí o
 * no, no una foto, y promediar bordes solo emborronaría la silueta.
 */
export function mascaraReducida(
  rgba: Uint8Array | Uint8ClampedArray,
  ancho: number,
  alto: number,
  maxLado: number,
  umbral = UMBRAL_ALFA,
): { mascara: Mascara; escala: number } {
  const escala = Math.min(1, maxLado / Math.max(ancho, alto));
  if (escala >= 1) {
    return { mascara: mascaraDeAlfa(rgba, ancho, alto, umbral), escala: 1 };
  }

  const anchoNuevo = Math.max(1, Math.round(ancho * escala));
  const altoNuevo = Math.max(1, Math.round(alto * escala));
  const datos = new Uint8Array(anchoNuevo * altoNuevo);

  for (let y = 0; y < altoNuevo; y++) {
    const origenY = Math.min(alto - 1, Math.floor(y / escala));
    for (let x = 0; x < anchoNuevo; x++) {
      const origenX = Math.min(ancho - 1, Math.floor(x / escala));
      datos[y * anchoNuevo + x] =
        rgba[(origenY * ancho + origenX) * 4 + 3] >= umbral ? 1 : 0;
    }
  }

  return {
    mascara: { ancho: anchoNuevo, alto: altoNuevo, datos },
    // La escala de verdad, no la pedida: el redondeo a píxeles enteros la
    // mueve, y quien convierte a milímetros necesita la que se aplicó.
    escala: anchoNuevo / ancho,
  };
}

/**
 * Deja un marco vacío alrededor de la silueta.
 *
 * Hace falta antes de engordar. Si el dibujo llega al filo de su imagen
 * —una foto recortada por los hombros, por ejemplo—, el milímetro de
 * separación no tiene hacia dónde crecer y la cuchilla acaba pasando
 * pegada al dibujo justo por ese lado, mientras que por los demás sí hay
 * margen. Con el marco, la silueta puede salirse de la imagen y el corte
 * queda a la misma distancia por los cuatro lados.
 */
export function rellenar(mascara: Mascara, borde: number): Mascara {
  if (borde <= 0) return mascara;

  const ancho = mascara.ancho + borde * 2;
  const alto = mascara.alto + borde * 2;
  const datos = new Uint8Array(ancho * alto);

  for (let y = 0; y < mascara.alto; y++) {
    datos.set(
      mascara.datos.subarray(y * mascara.ancho, (y + 1) * mascara.ancho),
      (y + borde) * ancho + borde,
    );
  }

  return { ancho, alto, datos };
}

/**
 * Engorda la silueta unos píxeles.
 *
 * Es lo que separa el corte del dibujo: sin esto la cuchilla pasaría justo
 * por el borde y cualquier desvío de medio milímetro se comería parte del
 * sticker. De paso cierra los huecos pequeños, que es lo que convierte una
 * letra con su punto en una sola pieza.
 *
 * Se hace con una transformada de distancia en dos pasadas (chamfer): para
 * cada punto se sabe a qué distancia está del dibujo más cercano, y se
 * rellena todo lo que quede dentro del radio. Recorrer un círculo por cada
 * píxel sería decenas de millones de operaciones por sticker.
 */
export function dilatar(mascara: Mascara, radio: number): Mascara {
  if (radio <= 0) return mascara;

  const { ancho, alto, datos } = mascara;
  const LEJOS = 1 << 28;
  // Chamfer 3-4: aproxima la distancia real con error por debajo del 6 %,
  // de sobra para separar una cuchilla del dibujo.
  const RECTO = 3;
  const DIAGONAL = 4;
  const limite = radio * RECTO;

  const distancia = new Int32Array(ancho * alto);
  for (let i = 0; i < distancia.length; i++) {
    distancia[i] = datos[i] === 1 ? 0 : LEJOS;
  }

  const mirar = (indice: number, desde: number, coste: number) => {
    const candidato = distancia[desde] + coste;
    if (candidato < distancia[indice]) distancia[indice] = candidato;
  };

  // Primera pasada: de arriba abajo y de izquierda a derecha.
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = y * ancho + x;
      if (distancia[i] === 0) continue;

      if (x > 0) mirar(i, i - 1, RECTO);
      if (y > 0) mirar(i, i - ancho, RECTO);
      if (x > 0 && y > 0) mirar(i, i - ancho - 1, DIAGONAL);
      if (x < ancho - 1 && y > 0) mirar(i, i - ancho + 1, DIAGONAL);
    }
  }

  // Segunda pasada: de abajo arriba y de derecha a izquierda.
  for (let y = alto - 1; y >= 0; y--) {
    for (let x = ancho - 1; x >= 0; x--) {
      const i = y * ancho + x;
      if (distancia[i] === 0) continue;

      if (x < ancho - 1) mirar(i, i + 1, RECTO);
      if (y < alto - 1) mirar(i, i + ancho, RECTO);
      if (x < ancho - 1 && y < alto - 1) mirar(i, i + ancho + 1, DIAGONAL);
      if (x > 0 && y < alto - 1) mirar(i, i + ancho - 1, DIAGONAL);
    }
  }

  const engordada = new Uint8Array(ancho * alto);
  for (let i = 0; i < engordada.length; i++) {
    engordada[i] = distancia[i] <= limite ? 1 : 0;
  }

  return { ancho, alto, datos: engordada };
}

/** Cuántos trozos sueltos hay, hasta un máximo (más allá no interesa). */
export function trozosSueltos(mascara: Mascara, maximo = 5): number {
  const { ancho, alto, datos } = mascara;
  const visto = new Uint8Array(datos.length);
  const pila: number[] = [];
  let trozos = 0;

  for (let inicio = 0; inicio < datos.length; inicio++) {
    if (datos[inicio] === 0 || visto[inicio] === 1) continue;

    trozos++;
    if (trozos >= maximo) return trozos;

    pila.push(inicio);
    visto[inicio] = 1;

    while (pila.length > 0) {
      const i = pila.pop()!;
      const x = i % ancho;
      const y = (i - x) / ancho;

      for (const [dx, dy] of VECINOS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= ancho || ny >= alto) continue;

        const j = ny * ancho + nx;
        if (datos[j] === 1 && visto[j] === 0) {
          visto[j] = 1;
          pila.push(j);
        }
      }
    }
  }

  return trozos;
}

const VECINOS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * El contorno de fuera de la silueta, recorriendo su borde.
 *
 * Se empieza en el primer píxel con dibujo y se va bordeando en el sentido
 * de las agujas del reloj hasta volver al principio (rastreo de Moore).
 * Devuelve los puntos en coordenadas de píxel; null si no hay nada que
 * rodear.
 */
export function contornoExterior(mascara: Mascara): Punto[] | null {
  const { ancho, alto, datos } = mascara;

  let inicio = -1;
  for (let i = 0; i < datos.length; i++) {
    if (datos[i] === 1) {
      inicio = i;
      break;
    }
  }
  if (inicio === -1) return null;

  const dentro = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < ancho && y < alto && datos[y * ancho + x] === 1;

  const puntos: Punto[] = [];
  const primeroX = inicio % ancho;
  const primeroY = (inicio - primeroX) / ancho;

  let x = primeroX;
  let y = primeroY;
  // Dirección de la que venimos, para no volver sobre los pasos.
  let direccion = 6;
  const maxPasos = ancho * alto * 4;

  for (let paso = 0; paso < maxPasos; paso++) {
    puntos.push({ x, y });

    let siguiente: { x: number; y: number; direccion: number } | null = null;
    for (let giro = 0; giro < 8; giro++) {
      const d = (direccion + 6 + giro) % 8;
      const nx = x + VECINOS_ORDENADOS[d][0];
      const ny = y + VECINOS_ORDENADOS[d][1];

      if (dentro(nx, ny)) {
        siguiente = { x: nx, y: ny, direccion: d };
        break;
      }
    }

    // Un solo píxel suelto: no hay borde que recorrer.
    if (!siguiente) break;

    x = siguiente.x;
    y = siguiente.y;
    direccion = siguiente.direccion;

    if (x === primeroX && y === primeroY && puntos.length > 2) break;
  }

  return puntos;
}

/** Los ocho vecinos en orden circular, empezando por la derecha. */
const VECINOS_ORDENADOS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

/**
 * Quita los puntos que no cambian la forma (Douglas-Peucker).
 *
 * Un contorno en bruto tiene un punto por píxel: miles. El plóter con miles
 * de puntos va a tirones y el corte sale facetado, además de tardar una
 * eternidad. Con tolerancia de medio milímetro quedan unas decenas y la
 * forma es la misma a ojo.
 */
export function simplificar(puntos: Punto[], tolerancia: number): Punto[] {
  if (puntos.length <= 2 || tolerancia <= 0) return puntos;

  const conservar = new Uint8Array(puntos.length);
  conservar[0] = 1;
  conservar[puntos.length - 1] = 1;

  const pendiente: [number, number][] = [[0, puntos.length - 1]];

  while (pendiente.length > 0) {
    const [desde, hasta] = pendiente.pop()!;
    if (hasta <= desde + 1) continue;

    let masLejos = -1;
    let distanciaMaxima = tolerancia;

    for (let i = desde + 1; i < hasta; i++) {
      const d = distanciaARecta(puntos[i], puntos[desde], puntos[hasta]);
      if (d > distanciaMaxima) {
        distanciaMaxima = d;
        masLejos = i;
      }
    }

    if (masLejos === -1) continue;

    conservar[masLejos] = 1;
    pendiente.push([desde, masLejos], [masLejos, hasta]);
  }

  return puntos.filter((_, i) => conservar[i] === 1);
}

function distanciaARecta(punto: Punto, a: Punto, b: Punto): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const largo = Math.hypot(dx, dy);

  if (largo === 0) return Math.hypot(punto.x - a.x, punto.y - a.y);

  return Math.abs(dy * punto.x - dx * punto.y + b.x * a.y - b.y * a.x) / largo;
}
