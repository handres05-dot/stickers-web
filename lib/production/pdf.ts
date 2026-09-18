import { PDFDocument, StandardFonts, rgb, type PDFImage } from "pdf-lib";
import { HOJA_SRA3, MARGEN_REGISTRO_MM } from "@/lib/packing";
import { urlPieza } from "@/lib/images/urls";
import { configCloudinary } from "@/lib/images/cloudinary";
import { lineaDeInformacion, mmAPuntos, posicionEnPagina } from "./geometria";
import type { PliegoResumen, ResumenPedido } from "@/lib/orders";

/**
 * El archivo que va a la impresora (FR-027, FR-042, FR-043).
 *
 * Un PDF por pedido, con **una página por hoja que hay que imprimir**: si
 * un pliego se pide tres veces, salen sus tres hojas numeradas. La página
 * mide lo que mide la hoja de verdad (SRA3) y cada pieza va exactamente
 * donde el empaquetado dijo, en milímetros: lo que se imprime es lo que el
 * cliente vio y lo que se le cobró.
 *
 * Las imágenes se piden a 250 ppp al tamaño físico de la pieza (FR-001a).
 */

/** Lado de cada marca de registro del plóter. */
const MARCA_MM = 5;
/** Separación de la marca respecto al borde del papel. */
const MARCA_DESDE_BORDE_MM = 5;

const TEXTO_MM = 2.6;

export async function pdfDePedido(resumen: ResumenPedido): Promise<Uint8Array> {
  const { cloudName } = configCloudinary();
  const documento = await PDFDocument.create();
  const tipografia = await documento.embedFont(StandardFonts.Helvetica);

  documento.setTitle(`Produccion ${resumen.codigo}`);
  documento.setCreator("PliegoStickers");

  // Cada diseño se descarga una sola vez y se dibuja tantas veces como
  // haga falta: una hoja con veinte stickers iguales son veinte dibujos,
  // pero una sola descarga.
  const imagenes = new Map<string, PDFImage>();
  const ahora = new Date();

  for (const pliego of resumen.pliegos) {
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
          codigo: resumen.codigo,
          hoja: indice + 1,
          deHojas: pliego.calculo.hojas.length,
          copia,
          deCopias: pliego.copiasCompletas,
          acabado: pliego.acabado.nombre,
          stickers: hoja.colocadas.length,
          fecha: ahora,
        });
      }
    }
  }

  return documento.save();
}

/** Cuántas páginas tendrá el archivo, sin llegar a generarlo. */
export function paginasDePedido(pliegos: PliegoResumen[]): number {
  return pliegos.reduce(
    (total, pliego) => total + pliego.calculo.hojas.length * pliego.copiasCompletas,
    0,
  );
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
 * Van en la franja del margen, nunca sobre el área de stickers, y
 * centrados: las esquinas son de las marcas de registro y tienen que
 * quedarse limpias. Abajo la línea completa; arriba solo el código, para
 * reconocer la hoja con el montón apilado.
 */
function escribirDatosDeLaHoja(
  pagina: Pagina,
  tipografia: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  datos: Parameters<typeof lineaDeInformacion>[0],
): void {
  const tamano = mmAPuntos(TEXTO_MM);
  const ancho = mmAPuntos(HOJA_SRA3.anchoMm);
  const alto = mmAPuntos(HOJA_SRA3.altoMm);
  const gris = rgb(0.35, 0.35, 0.35);

  const linea = lineaDeInformacion(datos);
  const anchoLinea = tipografia.widthOfTextAtSize(linea, tamano);

  pagina.drawText(linea, {
    x: (ancho - anchoLinea) / 2,
    y: mmAPuntos(MARGEN_REGISTRO_MM / 2 - TEXTO_MM / 2),
    size: tamano,
    font: tipografia,
    color: gris,
  });

  const anchoCodigo = tipografia.widthOfTextAtSize(datos.codigo, tamano);
  pagina.drawText(datos.codigo, {
    x: (ancho - anchoCodigo) / 2,
    y: alto - mmAPuntos(MARGEN_REGISTRO_MM / 2 + TEXTO_MM / 2),
    size: tamano,
    font: tipografia,
    color: gris,
  });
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
