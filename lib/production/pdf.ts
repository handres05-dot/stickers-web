import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import { HOJA_SRA3, MARGEN_REGISTRO_MM } from "@/lib/packing";
import { urlPieza } from "@/lib/images/urls";
import { configCloudinary } from "@/lib/images/cloudinary";
import {
  lineaDeIdentificacion,
  lineaDeProduccion,
  mmAPuntos,
  posicionEnPagina,
  type DatosDeHoja,
} from "./geometria";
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

/** Lado de cada marca de registro del plóter. */
const MARCA_MM = 5;
/** Separación de la marca respecto al borde del papel. */
const MARCA_DESDE_BORDE_MM = 5;

const TEXTO_MM = 2.6;
const TEXTO_MINIMO_MM = 1.8;
/** Hasta dónde puede llegar una línea sin acercarse a las marcas. */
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
  // pero una sola descarga.
  const imagenes = new Map<string, PDFImage>();

  for (const pliego of pliegos) {
    const porId = new Map(pliego.disenos.map((d) => [d.id, d]));

    for (let copia = 1; copia <= pliego.copiasCompletas; copia++) {
      for (const [indice, hoja] of pliego.calculo.hojas.entries()) {
        const pagina = documento.addPage([
          mmAPuntos(HOJA_SRA3.anchoMm),
          mmAPuntos(HOJA_SRA3.altoMm),
        ]);

        for (const pieza of hoja.colocadas) {
          const diseno = porId.get(pieza.id);
          if (!diseno) continue;

          const clave = `${diseno.id}@${pieza.anchoMm}x${pieza.altoMm}`;
          let imagen = imagenes.get(clave);

          if (!imagen) {
            const url = urlPieza(cloudName, diseno.publicId, {
              anchoMm: pieza.anchoMm,
              altoMm: pieza.altoMm,
              sinFondo: diseno.sinFondo,
              sinMargenes: diseno.sinMargenes,
              bordeMm: diseno.bordeMm,
            });
            imagen = await documento.embedPng(await descargar(url));
            imagenes.set(clave, imagen);
          }

          const posicion = posicionEnPagina(pieza, {
            margenMm: MARGEN_REGISTRO_MM,
            pagina: HOJA_SRA3,
          });

          pagina.drawImage(imagen, {
            x: mmAPuntos(posicion.xMm),
            y: mmAPuntos(posicion.yMm),
            width: mmAPuntos(pieza.anchoMm),
            height: mmAPuntos(pieza.altoMm),
          });
        }

        dibujarMarcasDeRegistro(pagina);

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
 * Dos líneas, en la franja del margen y nunca sobre el área de stickers.
 * Arriba, de quién es: con el montón apilado en la mesa es la que se lee.
 * Abajo, qué hacer con ella: es la que se lee al ponerla en la máquina.
 * Van centradas porque las esquinas son de las marcas de registro y tienen
 * que quedarse limpias.
 */
function escribirDatosDeLaHoja(
  pagina: Pagina,
  tipografia: PDFFont,
  datos: DatosDeHoja,
): void {
  const ancho = mmAPuntos(HOJA_SRA3.anchoMm);
  const alto = mmAPuntos(HOJA_SRA3.altoMm);
  const gris = rgb(0.35, 0.35, 0.35);

  const arriba = lineaDeIdentificacion(datos);
  const abajo = lineaDeProduccion(datos);

  const tamanoArriba = tamanoQueCabe(arriba, tipografia);
  pagina.drawText(arriba, {
    x: (ancho - tipografia.widthOfTextAtSize(arriba, tamanoArriba)) / 2,
    y: alto - mmAPuntos(MARGEN_REGISTRO_MM / 2 + TEXTO_MM / 2),
    size: tamanoArriba,
    font: tipografia,
    color: gris,
  });

  const tamanoAbajo = tamanoQueCabe(abajo, tipografia);
  pagina.drawText(abajo, {
    x: (ancho - tipografia.widthOfTextAtSize(abajo, tamanoAbajo)) / 2,
    y: mmAPuntos(MARGEN_REGISTRO_MM / 2 - TEXTO_MM / 2),
    size: tamanoAbajo,
    font: tipografia,
    color: gris,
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
