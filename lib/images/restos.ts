import { dilatar, mascaraDeAlfa, type Mascara } from "@/lib/production/silueta";

// Limpieza de lo que sobra después de quitar el fondo.
//
// El quitafondos con IA a veces deja manchas sueltas: un trozo de mesa, una
// sombra, el borde de otro objeto. Con el borde blanco puesto, cada mancha
// salía con su propio borde, y el corte del plóter, al ver varios trozos, se
// rendía y cortaba un rectángulo. Julio (29-11-2026): «el borde solo en la
// figura principal; si queda mal cortada, hay que descartar lo que sobra».
//
// Regla:
// - La figura principal es el trozo más grande.
// - Se queda también cualquier trozo pegado a ella (a menos de un 2 % del
//   lado de la imagen): el punto de una «i», un ojo, una gota. Esos acaban
//   unidos por el borde y por el corte.
// - Un trozo lejano solo se queda si es de verdad otra parte del dibujo:
//   grande (una cuarta parte de la figura principal o más) y macizo (casi
//   opaco de media). Dos palabras, dos personajes.
// - Todo lo demás se borra. Antes bastaba un 5 % para quedarse, y una
//   mancha difuminada de la foto de un café se quedaba con su borde y su
//   corte (Julio, 29-11-2026: «así no quiero que quede»). Esas manchas son
//   semitransparentes: el quitafondos no estaba seguro de ellas.

/** Un trozo lejano más pequeño que esto (frente al principal) es un resto. */
export const PROPORCION_RESTO = 0.25;
/** Opacidad media (0-255) por debajo de la cual un trozo lejano es una mancha. */
export const OPACIDAD_MACIZA = 200;
/** A menos de esta distancia (frente al lado mayor) cuenta como pegado. */
export const PROPORCION_CERCA = 0.02;
/** Margen que se respeta alrededor de lo que se queda: el antialias. */
const MARGEN_SUAVE_PX = 2;

export type ResultadoRestos = {
  /** Trozos que había, contando el principal. */
  trozos: number;
  /** Trozos que se han borrado. */
  borrados: number;
  /** Píxeles que tenían algo y ahora son transparentes. */
  pixelesBorrados: number;
};

/**
 * Borra los restos sueltos de una imagen RGBA, en el sitio (cambia `rgba`).
 * Devuelve qué ha hecho; si `pixelesBorrados` es 0, la imagen no cambió.
 */
export function quitarRestos(
  rgba: Uint8Array | Uint8ClampedArray,
  ancho: number,
  alto: number,
): ResultadoRestos {
  const mascara = mascaraDeAlfa(rgba, ancho, alto);
  const { etiquetas, areas } = etiquetar(mascara);
  const sumaAlfa = new Float64Array(areas.length);
  for (let i = 0; i < etiquetas.length; i++) {
    if (etiquetas[i] > 0) sumaAlfa[etiquetas[i] - 1] += rgba[i * 4 + 3];
  }
  const trozos = areas.length;
  if (trozos === 0) return { trozos: 0, borrados: 0, pixelesBorrados: 0 };

  let principal = 0;
  for (let k = 1; k < trozos; k++) if (areas[k] > areas[principal]) principal = k;

  // Lo que está cerca de la figura principal.
  const radioCerca = Math.max(2, Math.round(PROPORCION_CERCA * Math.max(ancho, alto)));
  const soloPrincipal: Mascara = { ancho, alto, datos: new Uint8Array(ancho * alto) };
  for (let i = 0; i < etiquetas.length; i++) {
    if (etiquetas[i] === principal + 1) soloPrincipal.datos[i] = 1;
  }
  const cerca = dilatar(soloPrincipal, radioCerca).datos;

  const seQueda = new Uint8Array(trozos);
  seQueda[principal] = 1;
  for (let i = 0; i < etiquetas.length; i++) {
    const k = etiquetas[i] - 1;
    if (k >= 0 && !seQueda[k] && cerca[i]) seQueda[k] = 1;
  }
  for (let k = 0; k < trozos; k++) {
    const grande = areas[k] >= PROPORCION_RESTO * areas[principal];
    const macizo = sumaAlfa[k] / areas[k] >= OPACIDAD_MACIZA;
    if (grande && macizo) seQueda[k] = 1;
  }

  const borrados = trozos - seQueda.reduce((a, b) => a + b, 0);

  // Zona que se respeta: lo que se queda y un par de píxeles alrededor,
  // para no comerse el borde suave del dibujo.
  const conservado: Mascara = { ancho, alto, datos: new Uint8Array(ancho * alto) };
  for (let i = 0; i < etiquetas.length; i++) {
    const k = etiquetas[i] - 1;
    if (k >= 0 && seQueda[k]) conservado.datos[i] = 1;
  }
  const zona = dilatar(conservado, MARGEN_SUAVE_PX).datos;

  let pixelesBorrados = 0;
  for (let i = 0; i < zona.length; i++) {
    if (zona[i] === 0 && rgba[i * 4 + 3] > 0) {
      rgba[i * 4 + 3] = 0;
      pixelesBorrados++;
    }
  }

  return { trozos, borrados, pixelesBorrados };
}

/** Numera los trozos (8 vecinos). Etiqueta 0 = vacío; trozo k = k + 1. */
function etiquetar(mascara: Mascara): { etiquetas: Int32Array; areas: number[] } {
  const { ancho, alto, datos } = mascara;
  const etiquetas = new Int32Array(datos.length);
  const areas: number[] = [];
  const pila: number[] = [];

  for (let inicio = 0; inicio < datos.length; inicio++) {
    if (datos[inicio] === 0 || etiquetas[inicio] !== 0) continue;
    const etiqueta = areas.length + 1;
    let area = 0;
    etiquetas[inicio] = etiqueta;
    pila.push(inicio);

    while (pila.length > 0) {
      const i = pila.pop()!;
      area++;
      const x = i % ancho;
      const y = (i - x) / ancho;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= alto) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if ((dx === 0 && dy === 0) || nx < 0 || nx >= ancho) continue;
          const j = ny * ancho + nx;
          if (datos[j] === 1 && etiquetas[j] === 0) {
            etiquetas[j] = etiqueta;
            pila.push(j);
          }
        }
      }
    }
    areas.push(area);
  }

  return { etiquetas, areas };
}
