import { pedirCuandoEsteLista } from "@/lib/images/esperar";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import { PNG } from "pngjs";
import { HOJA_SRA3, MARGENES_MM } from "@/lib/packing";
import { urlPieza } from "@/lib/images/urls";
import { configCloudinary } from "@/lib/images/cloudinary";
import { lineaDeHoja, mmAPuntos, posicionEnPagina, type DatosDeHoja } from "./geometria";
import { marcasDeRegistro, ESQUINA_RESERVADA_MM } from "./marcas";
import { svgDeCorte } from "./corte";
import { dxfDeCorte } from "./dxf";
import {
  BORDE_DE_PAPEL_MM,
  SANGRE_DE_CORTE_MM,
  contornoExterior,
  dilatar,
  mascaraReducida,
  rellenar,
  simplificar,
  trozosSueltos,
  type Punto,
} from "./silueta";
import { hexDeColorBorde } from "@/lib/piezas/limites";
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
 * vio y lo que se le cobró. Las imágenes se piden a la resolución de
 * producción al tamaño físico de la pieza (FR-001a).
 *
 * **Dos archivos por hoja** (SDD §5): el imprimible (imágenes, marcas de
 * registro y datos, sin línea de corte) y el de corte para la Cameo (los
 * caminos y las mismas marcas, sin imágenes). Los dos salen del mismo
 * plan, así que no pueden descuadrarse entre sí.
 */

/** Cuánto se puede desviar el trazado simplificado del contorno real. */
const TOLERANCIA_CORTE_MM = 0.2;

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
const ANCHO_SEGURO_MM = HOJA_SRA3.anchoMm - (ESQUINA_RESERVADA_MM + 5) * 2;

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

/** Una pieza lista para dibujar y cortar, en mm desde abajo a la izquierda. */
type PiezaDelPlan = {
  clave: string;
  bytes: ArrayBuffer;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  /** Medio corte, por la silueta: en mm absolutos desde abajo a la izquierda. */
  contorno: { x: number; y: number }[];
  /** Corte perforado, el papel de alrededor: mismas unidades. */
  exterior: { x: number; y: number }[];
};

type HojaDelPlan = { datos: DatosDeHoja; piezas: PiezaDelPlan[] };

/**
 * Todo lo que llevan las hojas de un material: qué imagen va dónde y por
 * dónde se corta. De aquí salen los dos archivos.
 */
/**
 * Descarga y traza cada diseño una sola vez por medida, de varias en
 * varias. Devuelve el mapa que el plan usa después sin esperar a nada.
 */
async function prepararPiezas(
  pliegos: PliegoResumen[],
  codigo: string,
): Promise<Map<string, PiezaPreparada>> {
  const { cloudName } = configCloudinary();

  // Lo que hay que traer, sin repetir. Las copias del pliego no cuentan:
  // la misma pieza en la copia 1 y en la 7 es el mismo archivo.
  const pedidas = new Map<string, { url: string; anchoMm: number; altoMm: number; disenoId: string }>();

  for (const pliego of pliegos) {
    const porId = new Map(pliego.disenos.map((d) => [d.id, d]));

    for (const hoja of pliego.calculo.hojas) {
      for (const pieza of hoja.colocadas) {
        const diseno = porId.get(pieza.id);
        if (!diseno) continue;

        const clave = `${diseno.id}@${pieza.anchoMm}x${pieza.altoMm}`;
        if (pedidas.has(clave)) continue;

        // El dibujo se pide un milímetro más pequeño por cada lado: ese
        // hueco es por donde pasará la cuchilla, y va dentro del tamaño
        // que pidió el cliente.
        const anchoMm = Math.max(1, pieza.anchoMm - SANGRE_DE_CORTE_MM * 2);
        const altoMm = Math.max(1, pieza.altoMm - SANGRE_DE_CORTE_MM * 2);

        pedidas.set(clave, {
          disenoId: diseno.id,
          anchoMm,
          altoMm,
          url: urlPieza(cloudName, diseno.publicId, {
            anchoMm,
            altoMm,
            sinFondo: diseno.sinFondo,
            sinMargenes: diseno.sinMargenes,
            bordeMm: diseno.bordeMm,
            bordeHex: hexDeColorBorde(diseno.bordeColor),
          }),
        });
      }
    }
  }

  const preparadas = new Map<string, PiezaPreparada>();
  const entradas = [...pedidas.entries()];

  for (let i = 0; i < entradas.length; i += DESCARGAS_A_LA_VEZ) {
    await Promise.all(
      entradas.slice(i, i + DESCARGAS_A_LA_VEZ).map(async ([clave, pedida]) => {
        const bytes = await descargar(pedida.url);
        const preparada: PiezaPreparada = {
          bytes,
          dibujoAnchoMm: pedida.anchoMm,
          dibujoAltoMm: pedida.altoMm,
          corte: siluetaDeCorte(bytes, pedida.anchoMm, pedida.altoMm),
        };
        preparadas.set(clave, preparada);

        // Constitución XI: cuando el corte se rinde y sale un rectángulo,
        // queda dicho, una vez por diseño y medida.
        if (preparada.corte.tipo === "rectangulo") {
          console.warn(
            `[corte] ${codigo} · diseño ${pedida.disenoId} · sale cuadrado: ${preparada.corte.motivo}`,
          );
        }
      }),
    );
  }

  return preparadas;
}

export type PlanDeMaterial = { material: string; hojas: HojaDelPlan[] };

/** Cuántas piezas se descargan a la vez. Ni una por una, ni todas de golpe. */
const DESCARGAS_A_LA_VEZ = 4;

export async function planDeMaterial(
  resumen: ResumenPedido,
  datos: DatosDelPedido,
  acabadoId?: string,
): Promise<PlanDeMaterial> {
  const pliegos = acabadoId
    ? resumen.pliegos.filter((pliego) => pliego.acabado.id === acabadoId)
    : resumen.pliegos;

  if (pliegos.length === 0) {
    throw new Error(`El pedido ${resumen.codigo} no tiene pliegos de ese material`);
  }

  // Cada diseño se descarga y se traza una sola vez por medida: una hoja
  // con veinte stickers iguales son veinte dibujos, pero una descarga.
  // Primero se mira todo lo que hará falta y se trae de varias en varias;
  // antes se pedía una pieza, se esperaba, y se pedía la siguiente, con lo
  // que un pedido mediano no cabía en el plazo de la petición.
  const preparadas = await prepararPiezas(pliegos, resumen.codigo);
  const hojas: HojaDelPlan[] = [];

  for (const pliego of pliegos) {
    const porId = new Map(pliego.disenos.map((d) => [d.id, d]));

    for (let copia = 1; copia <= pliego.copiasCompletas; copia++) {
      for (const [indice, hoja] of pliego.calculo.hojas.entries()) {
        const piezas: PiezaDelPlan[] = [];

        for (const pieza of hoja.colocadas) {
          const diseno = porId.get(pieza.id);
          if (!diseno) continue;

          const clave = `${diseno.id}@${pieza.anchoMm}x${pieza.altoMm}`;
          const preparada = preparadas.get(clave);
          if (!preparada) continue;

          const posicion = posicionEnPagina(pieza, { margenes: MARGENES_MM, pagina: HOJA_SRA3 });
          const x = posicion.xMm + (pieza.anchoMm - preparada.dibujoAnchoMm) / 2;
          const y = posicion.yMm + (pieza.altoMm - preparada.dibujoAltoMm) / 2;

          const corte = preparada.corte;
          const contorno =
            corte.tipo === "silueta"
              ? corte.puntos.map((p) => ({ x: x + p.x, y: y + p.y }))
              : rectanguloDeCorte(posicion, pieza);
          const exterior =
            corte.tipo === "silueta"
              ? corte.exterior.map((p) => ({ x: x + p.x, y: y + p.y }))
              : rectanguloDeCorte(posicion, pieza, BORDE_DE_PAPEL_MM);

          piezas.push({
            clave,
            bytes: preparada.bytes,
            x,
            y,
            ancho: preparada.dibujoAnchoMm,
            alto: preparada.dibujoAltoMm,
            contorno,
            exterior,
          });
        }

        hojas.push({
          piezas,
          datos: {
            ...datos,
            hoja: indice + 1,
            deHojas: pliego.calculo.hojas.length,
            copia,
            deCopias: pliego.copiasCompletas,
            acabado: pliego.acabado.nombre,
            stickers: hoja.colocadas.length,
            // FR-044: la hoja avisa de que hay una aclaración que leer.
            tieneNota: Boolean(pliego.nota),
          },
        });
      }
    }
  }

  return { material: pliegos[0].acabado.nombre, hojas };
}

/**
 * El archivo imprimible de un material: imágenes, marcas de registro y la
 * línea de datos. **Sin línea de corte**: el corte va en su propio archivo.
 * Sin `acabadoId` entran todos los pliegos, que es lo que pasa cuando el
 * pedido lleva un solo material.
 */
export async function pdfDeMaterial(
  resumen: ResumenPedido,
  datos: DatosDelPedido,
  acabadoId?: string,
): Promise<Uint8Array> {
  return pdfDelPlan(await planDeMaterial(resumen, datos, acabadoId), resumen.codigo);
}

/** El PDF de un plan ya calculado (ver `archivosDeMaterial`). */
export async function pdfDelPlan(plan: PlanDeMaterial, codigo: string): Promise<Uint8Array> {
  const documento = await PDFDocument.create();
  const tipografia = await documento.embedFont(StandardFonts.Helvetica);
  documento.setTitle(`Produccion ${codigo} ${plan.material}`);
  documento.setCreator("Visual");

  const imagenes = new Map<string, PDFImage>();

  for (const hoja of plan.hojas) {
    const pagina = documento.addPage([mmAPuntos(HOJA_SRA3.anchoMm), mmAPuntos(HOJA_SRA3.altoMm)]);

    for (const pieza of hoja.piezas) {
      let imagen = imagenes.get(pieza.clave);
      if (!imagen) {
        imagen = await documento.embedPng(pieza.bytes);
        imagenes.set(pieza.clave, imagen);
      }
      pagina.drawImage(imagen, {
        x: mmAPuntos(pieza.x),
        y: mmAPuntos(pieza.y),
        width: mmAPuntos(pieza.ancho),
        height: mmAPuntos(pieza.alto),
      });
    }

    dibujarMarcasDeRegistro(pagina);
    escribirDatosDeLaHoja(pagina, tipografia, hoja.datos);
  }

  return documento.save();
}

/** Los archivos de corte de una hoja, en los formatos que sirven en el taller. */
export type ArchivosDeCorte = {
  /** Los dos cortes juntos, por color. Para Studio Designer o superior. */
  svg: string;
  /** Solo el medio corte, para Studio Standard (no abre SVG). */
  medioCorteDxf: string;
  /** Solo el perforado, para Studio Standard. */
  perforadoDxf: string;
};

/**
 * Los archivos de corte de un material, uno por hoja, a tamaño real en mm:
 * solo los caminos de corte, sin imágenes ni marcas. Las marcas las pone
 * Silhouette Studio con los mismos números que el imprimible.
 */
export async function cortesDeMaterial(
  resumen: ResumenPedido,
  datos: DatosDelPedido,
  acabadoId?: string,
): Promise<ArchivosDeCorte[]> {
  return cortesDelPlan(await planDeMaterial(resumen, datos, acabadoId), resumen.codigo);
}

/**
 * Los dos archivos a la vez, con **un solo** plan.
 *
 * Pedir el PDF y luego los cortes calculaba el plan dos veces: se
 * descargaban y se volvían a trazar todas las piezas, en serie, con un
 * plazo de 60 s por pieza cada vez. Es lo que hacía que un pedido mediano
 * no terminara dentro del tiempo de la petición.
 */
export async function archivosDeMaterial(
  resumen: ResumenPedido,
  datos: DatosDelPedido,
  acabadoId?: string,
): Promise<{ pdf: Uint8Array; cortes: ArchivosDeCorte[] }> {
  const plan = await planDeMaterial(resumen, datos, acabadoId);
  return {
    pdf: await pdfDelPlan(plan, resumen.codigo),
    cortes: cortesDelPlan(plan, resumen.codigo),
  };
}

/** Los archivos de corte de un plan ya calculado. */
export function cortesDelPlan(plan: PlanDeMaterial, codigo: string): ArchivosDeCorte[] {
  const alto = HOJA_SRA3.altoMm;

  return plan.hojas.map((hoja, i) => {
    // El plan cuenta desde abajo, como el PDF; los cortes, desde arriba.
    const caminos = hoja.piezas.map((p) => p.contorno.map((q) => ({ x: q.x, y: alto - q.y })));
    const exteriores = hoja.piezas.map((p) => p.exterior.map((q) => ({ x: q.x, y: alto - q.y })));
    return {
      svg: svgDeCorte({
        ...HOJA_SRA3,
        caminos,
        exteriores,
        titulo: `${codigo} · ${plan.material} · página ${i + 1} de ${plan.hojas.length}`,
      }),
      medioCorteDxf: dxfDeCorte({ ...HOJA_SRA3, caminos, capa: "medio-corte", color: 6 }),
      perforadoDxf: dxfDeCorte({ ...HOJA_SRA3, caminos: exteriores, capa: "perforado", color: 4 }),
    };
  });
}

type Pagina = ReturnType<PDFDocument["addPage"]>;

/**
 * Las cuatro L que la Cameo busca para saber dónde está la hoja (FR-043).
 * Son las que Silhouette Studio pone al cortar (lib/production/marcas).
 */
function dibujarMarcasDeRegistro(pagina: Pagina): void {
  for (const marca of marcasDeRegistro()) {
    pagina.drawRectangle({
      x: mmAPuntos(marca.x),
      // Las marcas cuentan desde arriba; el PDF, desde abajo.
      y: mmAPuntos(HOJA_SRA3.altoMm - marca.y - marca.alto),
      width: mmAPuntos(marca.ancho),
      height: mmAPuntos(marca.alto),
      color: rgb(0, 0, 0),
    });
  }
}

/**
 * Los datos del pedido impresos en la hoja (FR-042).
 *
 * Una sola línea, centrada en el margen ancho de abajo (SDD §5), que es el
 * que se reserva para esto. En un solo borde, para no obligar a girar la
 * hoja para leerla entera.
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
    y: mmAPuntos(MARGENES_MM.abajo / 2 - TEXTO_MM / 2),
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
  bytes: ArrayBuffer;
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
  | {
      tipo: "silueta";
      /** Medio corte, por la silueta. */
      puntos: Punto[];
      /** Corte perforado, `BORDE_DE_PAPEL_MM` más por fuera. */
      exterior: Punto[];
    }
  | { tipo: "rectangulo"; motivo: string };

/**
 * Convierte la transparencia de la imagen en un camino de corte (FR-048).
 *
 * El dibujo se engorda un milímetro antes de trazarlo: por ahí pasa la
 * cuchilla, separada del dibujo. Si al engordarlo siguen quedando trozos
 * sueltos —un dibujo con partes separadas—, se renuncia a la silueta y se
 * corta el rectángulo: rodear solo el trozo más grande dejaría el resto sin
 * cortar, o peor, lo cortaría por la mitad.
 */
/**
 * Lo más grande sobre lo que se traza una silueta. Por encima se reduce:
 * ver `mascaraReducida`.
 */
const LADO_MAXIMO_TRAZADO_PX = 2000;

export function siluetaDeCorte(bytes: ArrayBuffer, anchoMm: number, altoMm: number): Corte {
  try {
    const png = PNG.sync.read(Buffer.from(bytes));

    // Cada eje con su escala. `c_limit` devuelve la imagen con **su**
    // proporción, que no tiene por qué ser exactamente la de la pieza
    // redondeada a milímetros, y aplicar la escala horizontal al eje
    // vertical descoloca el corte.
    // El trazado se hace sobre una versión reducida cuando la imagen es
    // enorme: un A4 a 300 ppp son 8,7 millones de píxeles y cada paso
    // reserva un array de ese tamaño, varias veces por pieza. A 2.000 px de
    // lado quedan casi siete píxeles por milímetro, muy por encima de las
    // dos décimas de tolerancia con las que corta la cuchilla.
    const { mascara } = mascaraReducida(
      png.data,
      png.width,
      png.height,
      LADO_MAXIMO_TRAZADO_PX,
    );

    const pxPorMmX = mascara.ancho / anchoMm;
    const pxPorMmY = mascara.alto / altoMm;

    // El radio se toma de la escala mayor para que la separación sea de al
    // menos un milímetro también en el eje más apretado.
    const escala = Math.max(pxPorMmX, pxPorMmY);
    const radio = Math.max(1, Math.round(SANGRE_DE_CORTE_MM * escala));
    // El perforado va más por fuera: el marco tiene que dejarle sitio a él.
    const radioExterior = Math.max(
      radio + 1,
      Math.round((SANGRE_DE_CORTE_MM + BORDE_DE_PAPEL_MM) * escala),
    );

    // El marco es lo que permite que la silueta se salga de la imagen. Sin
    // él, un dibujo que llega al filo —una foto recortada por los hombros—
    // se queda sin separación justo por ese lado y el corte sale
    // descentrado.
    const conSitio = rellenar(mascara, radioExterior);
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

    // Si el medio corte rodea el dibujo entero, el perforado —más gordo—
    // también: no puede tener más trozos que él.
    const contornoFuera = contornoExterior(dilatar(conSitio, radioExterior));
    if (!contornoFuera || contornoFuera.length < 8) {
      return { tipo: "rectangulo", motivo: "no se pudo rodear el papel del sticker" };
    }

    // De píxeles a milímetros, descontando el marco. El eje vertical se da
    // la vuelta: la imagen cuenta desde arriba y el PDF desde abajo.
    const aMm = (camino: Punto[]) =>
      simplificar(camino, TOLERANCIA_CORTE_MM * escala).map((punto) => ({
        x: (punto.x - radioExterior) / pxPorMmX,
        y: altoMm - (punto.y - radioExterior) / pxPorMmY,
      }));

    return { tipo: "silueta", puntos: aMm(contorno), exterior: aMm(contornoFuera) };
  } catch (error) {
    console.error("[corte] no se pudo trazar la silueta:", error);
    return { tipo: "rectangulo", motivo: "la imagen no se pudo leer" };
  }
}

/** La salida segura: el rectángulo de la pieza, cuando no hay silueta. */
function rectanguloDeCorte(
  posicion: { xMm: number; yMm: number },
  pieza: { anchoMm: number; altoMm: number },
  holgura = 0,
): { x: number; y: number }[] {
  const xMm = posicion.xMm - holgura;
  const yMm = posicion.yMm - holgura;
  const anchoMm = pieza.anchoMm + holgura * 2;
  const altoMm = pieza.altoMm + holgura * 2;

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
  // La primera vez que se pide una pieza sin fondo a tamaño de impresión,
  // Cloudinary contesta que la está preparando: se espera a que salga.
  const respuesta = await pedirCuandoEsteLista(url, { plazoMs: 60_000, pausaMs: 2_000 });

  if (!respuesta.ok) {
    throw new Error(
      `No se pudo descargar una pieza para el archivo de producción (${respuesta.status})`,
    );
  }

  return respuesta.arrayBuffer();
}
