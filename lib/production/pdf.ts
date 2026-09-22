import {
  LineJoinStyle,
  PDFDocument,
  StandardFonts,
  closePath,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setLineJoin,
  setLineWidth,
  setStrokingColor,
  stroke,
  type PDFFont,
  type PDFImage,
} from "pdf-lib";
import { PNG } from "pngjs";
import { HOJA_SRA3, MARGEN_REGISTRO_MM } from "@/lib/packing";
import { urlPieza } from "@/lib/images/urls";
import { configCloudinary } from "@/lib/images/cloudinary";
import { lineaDeHoja, mmAPuntos, posicionEnPagina, type DatosDeHoja } from "./geometria";
import {
  SANGRE_DE_CORTE_MM,
  contornoExterior,
  dilatar,
  mascaraDeAlfa,
  rellenar,
  simplificar,
  trozosSueltos,
  type Punto,
} from "./silueta";
import type { PliegoResumen, ResumenPedido } from "@/lib/orders";

/**
 * El archivo que va a la impresora (FR-027, FR-042, FR-043).
 *
 * **Un PDF por material.** Un pedido con dos acabados da dos archivos, cada
 * uno solo con sus hojas: así se llevan a imprimir por separado y no hay
 * que ir separando hojas de un montón mezclado.
 *
 * Dentro de cada archivo, una página por hoja que hay que imprimir: si un
 * pliego se pide tres veces, salen sus tres hojas numeradas. La página mide
 * lo que mide la hoja de verdad (SRA3) y cada pieza va exactamente donde el
 * empaquetado dijo, en milímetros: lo que se imprime es lo que el cliente
 * vio y lo que se le cobró. Las imágenes se piden a 250 ppp al tamaño
 * físico de la pieza (FR-001a).
 */

/**
 * Marcas de registro del plóter (FR-043).
 *
 * **Apagadas.** Son los cuadrados que el Graphtec busca para saber dónde
 * está la hoja y cortar por donde toca, pero su tamaño y su posición nunca
 * se han comprobado con una impresión real: tal y como estaban, eran cuatro
 * cuadrados negros que a lo mejor el sensor ni encuentra.
 *
 * Cuando se haga la primera prueba con el plóter, se pone esto en `true`,
 * se ajustan las dos medidas de abajo con lo que pida la máquina, y vuelven
 * — pero medidas, no adivinadas.
 */
const MARCAS_DE_REGISTRO = false;
/** Lado de cada marca de registro del plóter. */
const MARCA_MM = 5;
/** Separación de la marca respecto al borde del papel. */
const MARCA_DESDE_BORDE_MM = 5;

/** Cuánto se puede desviar el trazado simplificado del contorno real. */
const TOLERANCIA_CORTE_MM = 0.2;

/** Grosor con el que se dibuja la línea de corte. No se imprime: se corta. */
const TRAZO_CORTE_MM = 0.1;

/**
 * Tamaño del texto del margen.
 *
 * 2 mm es el suelo razonable para tóner sobre vinilo: por debajo, las
 * letras se empastan y deja de leerse. Se encoge hasta 1,6 mm solo si un
 * correo muy largo no cabe de otra forma.
 */
const TEXTO_MM = 2;
const TEXTO_MINIMO_MM = 1.6;
/** Hasta dónde puede llegar la línea sin acercarse a las esquinas. */
const ANCHO_SEGURO_MM = HOJA_SRA3.anchoMm - (MARCA_DESDE_BORDE_MM + MARCA_MM + 5) * 2;

export type DatosDelPedido = {
  codigo: string;
  nombre: string | null;
  email: string | null;
  fechaPedido: Date;
};

export type MaterialDePedido = {
  acabadoId: string;
  nombre: string;
  paginas: number;
  hojasDistintas: number;
  stickers: number;
};

/**
 * Los materiales del pedido, cada uno con el trabajo que lleva. De aquí
 * salen los archivos: uno por cada elemento de esta lista.
 */
export function materialesDePedido(pliegos: PliegoResumen[]): MaterialDePedido[] {
  const porAcabado = new Map<string, MaterialDePedido>();

  for (const pliego of pliegos) {
    const paginas = pliego.calculo.hojas.length * pliego.copiasCompletas;
    const material = porAcabado.get(pliego.acabado.id);

    if (material) {
      material.paginas += paginas;
      material.hojasDistintas += pliego.calculo.hojas.length;
      material.stickers += pliego.calculo.stickersTotales;
    } else {
      porAcabado.set(pliego.acabado.id, {
        acabadoId: pliego.acabado.id,
        nombre: pliego.acabado.nombre,
        paginas,
        hojasDistintas: pliego.calculo.hojas.length,
        stickers: pliego.calculo.stickersTotales,
      });
    }
  }

  return [...porAcabado.values()];
}

/**
 * El archivo de un material. Sin `acabadoId` entran todos los pliegos, que
 * es lo que pasa cuando el pedido lleva un solo material.
 */
export async function pdfDeMaterial(
  resumen: ResumenPedido,
  datos: DatosDelPedido,
  acabadoId?: string,
): Promise<Uint8Array> {
  const pliegos = acabadoId
    ? resumen.pliegos.filter((pliego) => pliego.acabado.id === acabadoId)
    : resumen.pliegos;

  if (pliegos.length === 0) {
    throw new Error(`El pedido ${resumen.codigo} no tiene pliegos de ese material`);
  }

  const { cloudName } = configCloudinary();
  const documento = await PDFDocument.create();
  const tipografia = await documento.embedFont(StandardFonts.Helvetica);

  documento.setTitle(`Produccion ${resumen.codigo} ${pliegos[0].acabado.nombre}`);
  documento.setCreator("PliegoStickers");

  // Cada diseño se descarga una sola vez y se dibuja tantas veces como
  // haga falta: una hoja con veinte stickers iguales son veinte dibujos,
  // pero una sola descarga. Y se traza una sola vez, que es lo caro.
  const imagenes = new Map<string, PiezaPreparada>();

  for (const pliego of pliegos) {
    const porId = new Map(pliego.disenos.map((d) => [d.id, d]));

    for (let copia = 1; copia <= pliego.copiasCompletas; copia++) {
      for (const [indice, hoja] of pliego.calculo.hojas.entries()) {
        const pagina = documento.addPage([
          mmAPuntos(HOJA_SRA3.anchoMm),
          mmAPuntos(HOJA_SRA3.altoMm),
        ]);
        const cortes: LineaDeCorte[] = [];

        for (const pieza of hoja.colocadas) {
          const diseno = porId.get(pieza.id);
          if (!diseno) continue;

          const clave = `${diseno.id}@${pieza.anchoMm}x${pieza.altoMm}`;
          let preparada = imagenes.get(clave);

          if (!preparada) {
            // El dibujo se pide un milímetro más pequeño por cada lado: ese
            // hueco es por donde pasará la cuchilla, y va dentro del tamaño
            // que pidió el cliente.
            const dibujoAnchoMm = Math.max(1, pieza.anchoMm - SANGRE_DE_CORTE_MM * 2);
            const dibujoAltoMm = Math.max(1, pieza.altoMm - SANGRE_DE_CORTE_MM * 2);

            const url = urlPieza(cloudName, diseno.publicId, {
              anchoMm: dibujoAnchoMm,
              altoMm: dibujoAltoMm,
              sinFondo: diseno.sinFondo,
              sinMargenes: diseno.sinMargenes,
              bordeMm: diseno.bordeMm,
            });

            const bytes = await descargar(url);
            preparada = {
              imagen: await documento.embedPng(bytes),
              dibujoAnchoMm,
              dibujoAltoMm,
              corte: siluetaDeCorte(bytes, dibujoAnchoMm, dibujoAltoMm),
            };
            imagenes.set(clave, preparada);

            // Constitución XI: cuando el corte se rinde y sale un
            // rectángulo, queda dicho. El motivo se calculaba desde el
            // principio y se tiraba, así que un sticker salía cuadrado sin
            // que nadie pudiera saber por qué. Va una sola vez por diseño
            // y medida, no por cada sticker colocado.
            if (preparada.corte.tipo === "rectangulo") {
              console.warn(
                `[corte] ${resumen.codigo} · diseño ${diseno.id} · ` +
                  `sale cuadrado: ${preparada.corte.motivo}`,
              );
            }
          }

          const posicion = posicionEnPagina(pieza, {
            margenMm: MARGEN_REGISTRO_MM,
            pagina: HOJA_SRA3,
          });

          const dibujoX = posicion.xMm + (pieza.anchoMm - preparada.dibujoAnchoMm) / 2;
          const dibujoY = posicion.yMm + (pieza.altoMm - preparada.dibujoAltoMm) / 2;

          pagina.drawImage(preparada.imagen, {
            x: mmAPuntos(dibujoX),
            y: mmAPuntos(dibujoY),
            width: mmAPuntos(preparada.dibujoAnchoMm),
            height: mmAPuntos(preparada.dibujoAltoMm),
          });

          cortes.push({ corte: preparada.corte, x: dibujoX, y: dibujoY, pieza, posicion });
        }

        // El corte va encima de todo lo impreso, para que ninguna pieza lo
        // tape en el archivo.
        for (const linea of cortes) dibujarCorte(pagina, linea);
        cortes.length = 0;

        if (MARCAS_DE_REGISTRO) dibujarMarcasDeRegistro(pagina);

        escribirDatosDeLaHoja(pagina, tipografia, {
          ...datos,
          hoja: indice + 1,
          deHojas: pliego.calculo.hojas.length,
          copia,
          deCopias: pliego.copiasCompletas,
          acabado: pliego.acabado.nombre,
          stickers: hoja.colocadas.length,
          // FR-044: la hoja avisa de que hay una aclaración que leer. La
          // nota entera vive en el panel: en letra de 2 mm no se leería.
          tieneNota: Boolean(pliego.nota),
        });
      }
    }
  }

  return documento.save();
}

type Pagina = ReturnType<PDFDocument["addPage"]>;

/**
 * Las cuatro marcas que el plóter busca para saber dónde está la hoja
 * (FR-043, ADR-009). Van dentro de la franja reservada, así que no se comen
 * área vendible, y quedan separadas del área de stickers.
 *
 * [PENDIENTE] Tamaño y posición hay que confirmarlos con una impresión real
 * en el Graphtec CE8000 antes de producir de verdad: si el sensor no las
 * encuentra, el corte no arranca.
 */
function dibujarMarcasDeRegistro(pagina: Pagina): void {
  const lado = mmAPuntos(MARCA_MM);
  const desde = mmAPuntos(MARCA_DESDE_BORDE_MM);
  const ancho = mmAPuntos(HOJA_SRA3.anchoMm);
  const alto = mmAPuntos(HOJA_SRA3.altoMm);

  const esquinas = [
    { x: desde, y: desde },
    { x: ancho - desde - lado, y: desde },
    { x: desde, y: alto - desde - lado },
    { x: ancho - desde - lado, y: alto - desde - lado },
  ];

  for (const esquina of esquinas) {
    pagina.drawRectangle({
      x: esquina.x,
      y: esquina.y,
      width: lado,
      height: lado,
      color: rgb(0, 0, 0),
    });
  }
}

/**
 * Los datos del pedido impresos en la hoja (FR-042).
 *
 * Una sola línea, en el margen de abajo y centrada, lo más pequeña que se
 * puede leer. El margen es sitio reservado para el plóter, no sitio libre:
 * cuanto menos se ocupe, mejor. Y en un solo borde, para no obligar a girar
 * la hoja para leerla entera.
 */
function escribirDatosDeLaHoja(
  pagina: Pagina,
  tipografia: PDFFont,
  datos: DatosDeHoja,
): void {
  const ancho = mmAPuntos(HOJA_SRA3.anchoMm);
  const linea = lineaDeHoja(datos);
  const tamano = tamanoQueCabe(linea, tipografia);

  pagina.drawText(linea, {
    x: (ancho - tipografia.widthOfTextAtSize(linea, tamano)) / 2,
    y: mmAPuntos(MARGEN_REGISTRO_MM / 2 - TEXTO_MM / 2),
    size: tamano,
    font: tipografia,
    color: rgb(0.35, 0.35, 0.35),
  });
}

/**
 * Encoge la letra si la línea no cabe entre las marcas de registro. Un
 * correo largo no debe empujar el texto hasta debajo de una marca: ahí el
 * plóter deja de encontrarla y el corte no arranca.
 */
function tamanoQueCabe(texto: string, tipografia: PDFFont): number {
  const maximo = mmAPuntos(ANCHO_SEGURO_MM);
  let tamano = mmAPuntos(TEXTO_MM);

  while (
    tipografia.widthOfTextAtSize(texto, tamano) > maximo &&
    tamano > mmAPuntos(TEXTO_MINIMO_MM)
  ) {
    tamano -= 0.25;
  }

  return tamano;
}

type PiezaPreparada = {
  imagen: PDFImage;
  dibujoAnchoMm: number;
  dibujoAltoMm: number;
  corte: Corte;
};

/**
 * Por dónde corta el plóter esta pieza.
 *
 * `silueta` son puntos en milímetros respecto a la esquina de abajo a la
 * izquierda del dibujo. Si no se pudo trazar, se corta el rectángulo, que
 * es la salida segura: vale más un sticker cuadrado que uno partido.
 */
export type Corte =
  | { tipo: "silueta"; puntos: Punto[] }
  | { tipo: "rectangulo"; motivo: string };

type LineaDeCorte = {
  corte: Corte;
  x: number;
  y: number;
  pieza: { anchoMm: number; altoMm: number };
  posicion: { xMm: number; yMm: number };
};

/**
 * Convierte la transparencia de la imagen en un camino de corte (FR-048).
 *
 * El dibujo se engorda un milímetro antes de trazarlo: por ahí pasa la
 * cuchilla, separada del dibujo. Si al engordarlo siguen quedando trozos
 * sueltos —un dibujo con partes separadas—, se renuncia a la silueta y se
 * corta el rectángulo: rodear solo el trozo más grande dejaría el resto sin
 * cortar, o peor, lo cortaría por la mitad.
 */
export function siluetaDeCorte(bytes: ArrayBuffer, anchoMm: number, altoMm: number): Corte {
  try {
    const png = PNG.sync.read(Buffer.from(bytes));

    // Cada eje con su escala. `c_limit` devuelve la imagen con **su**
    // proporción, que no tiene por qué ser exactamente la de la pieza
    // redondeada a milímetros, y aplicar la escala horizontal al eje
    // vertical descoloca el corte.
    const pxPorMmX = png.width / anchoMm;
    const pxPorMmY = png.height / altoMm;

    // El radio se toma de la escala mayor para que la separación sea de al
    // menos un milímetro también en el eje más apretado.
    const radio = Math.max(1, Math.round(SANGRE_DE_CORTE_MM * Math.max(pxPorMmX, pxPorMmY)));

    // El marco es lo que permite que la silueta se salga de la imagen. Sin
    // él, un dibujo que llega al filo —una foto recortada por los hombros—
    // se queda sin separación justo por ese lado y el corte sale
    // descentrado.
    const conSitio = rellenar(mascaraDeAlfa(png.data, png.width, png.height), radio);
    const engordada = dilatar(conSitio, radio);

    const trozos = trozosSueltos(engordada, 3);
    if (trozos === 0) return { tipo: "rectangulo", motivo: "la imagen no tiene dibujo" };
    if (trozos > 1) {
      return { tipo: "rectangulo", motivo: `el dibujo tiene ${trozos} trozos separados` };
    }

    const contorno = contornoExterior(engordada);
    if (!contorno || contorno.length < 8) {
      return { tipo: "rectangulo", motivo: "no se pudo rodear el dibujo" };
    }

    const simple = simplificar(contorno, TOLERANCIA_CORTE_MM * Math.max(pxPorMmX, pxPorMmY));

    // De píxeles a milímetros, descontando el marco. El eje vertical se da
    // la vuelta: la imagen cuenta desde arriba y el PDF desde abajo.
    const puntos = simple.map((punto) => ({
      x: (punto.x - radio) / pxPorMmX,
      y: altoMm - (punto.y - radio) / pxPorMmY,
    }));

    return { tipo: "silueta", puntos };
  } catch (error) {
    console.error("[corte] no se pudo trazar la silueta:", error);
    return { tipo: "rectangulo", motivo: "la imagen no se pudo leer" };
  }
}

/**
 * Dibuja la línea de corte (FR-048).
 *
 * **Un solo camino cerrado por sticker**, no un montón de rayas sueltas.
 * La diferencia no es de limpieza: el plóter trata cada trazo como un corte
 * aparte, así que con rayas sueltas levantaría y bajaría la cuchilla
 * cincuenta veces por sticker — lento, ruidoso y con una marca en cada
 * pinchazo. Con un camino cerrado da una sola vuelta sin levantar.
 *
 * Va en magenta puro y con trazo finísimo: es una instrucción para la
 * máquina, no tinta. En el programa del plóter se elige ese color como "lo
 * que se corta" y el resto se imprime.
 */
function dibujarCorte(pagina: Pagina, linea: LineaDeCorte): void {
  const puntos =
    linea.corte.tipo === "silueta"
      ? linea.corte.puntos.map((punto) => ({
          x: linea.x + punto.x,
          y: linea.y + punto.y,
        }))
      : rectanguloDeCorte(linea);

  if (puntos.length < 3) return;

  const operadores = [
    pushGraphicsState(),
    setStrokingColor(rgb(1, 0, 1)),
    setLineWidth(mmAPuntos(TRAZO_CORTE_MM)),
    // Esquinas redondeadas: una punta en pico hace que la cuchilla gire
    // sobre sí misma y deje una marca en el vinilo.
    setLineJoin(LineJoinStyle.Round),
    moveTo(mmAPuntos(puntos[0].x), mmAPuntos(puntos[0].y)),
    ...puntos.slice(1).map((punto) => lineTo(mmAPuntos(punto.x), mmAPuntos(punto.y))),
    closePath(),
    stroke(),
    popGraphicsState(),
  ];

  pagina.pushOperators(...operadores);
}

/** La salida segura: el rectángulo de la pieza, cuando no hay silueta. */
function rectanguloDeCorte(linea: LineaDeCorte): { x: number; y: number }[] {
  const { xMm, yMm } = linea.posicion;
  const { anchoMm, altoMm } = linea.pieza;

  return [
    { x: xMm, y: yMm },
    { x: xMm + anchoMm, y: yMm },
    { x: xMm + anchoMm, y: yMm + altoMm },
    { x: xMm, y: yMm + altoMm },
  ];
}

async function descargar(url: string): Promise<ArrayBuffer> {
  // Generar la pieza a tamaño de impresión con el fondo recortado puede
  // tardar; se espera de más antes que devolver un archivo incompleto.
  const respuesta = await fetch(url, { signal: AbortSignal.timeout(60_000) });

  if (!respuesta.ok) {
    throw new Error(
      `No se pudo descargar una pieza para el archivo de producción (${respuesta.status})`,
    );
  }

  return respuesta.arrayBuffer();
}
