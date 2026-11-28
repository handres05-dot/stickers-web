/// <reference lib="webworker" />
// Quitafondos en el navegador (SDD §4, §7). Corre en un Worker para que la
// página no se congele mientras la IA trabaja.
//
// Solo se usa con tarjeta gráfica (WebGPU). Sin ella, en un ordenador
// normal tarda más de 10 s, así que el editor se queda con el recorte del
// servidor (plan B). Esa decisión la toma `index.ts`, no este archivo.

import * as ort from "onnxruntime-web/webgpu";
import {
  LADO_MODELO,
  mascaraNitida,
  medidaDeSalida,
  prepararEntrada,
  proporcionDibujo,
  rellenarHuecos,
} from "./mascara";
import type { MensajeAlWorker, RespuestaDelWorker } from "./protocolo";

declare const self: DedicatedWorkerGlobalScope;

let sesion: Promise<ort.InferenceSession> | null = null;
let entrada: Float32Array | undefined;

function abrirSesion(urlModelo: string, urlMotor: string): Promise<ort.InferenceSession> {
  if (!sesion) {
    ort.env.wasm.wasmPaths = urlMotor;
    ort.env.wasm.numThreads = 1;
    sesion = ort.InferenceSession.create(urlModelo, {
      executionProviders: ["webgpu"],
      graphOptimizationLevel: "all",
    });
    // Si falla, la próxima vez se vuelve a intentar desde cero.
    sesion.catch(() => {
      sesion = null;
    });
  }
  return sesion;
}

async function recortar(
  imagen: Blob,
  ladoMax: number,
  urlModelo: string,
  urlMotor: string,
): Promise<{ png: Blob; ancho: number; alto: number; dibujo: number }> {
  const s = await abrirSesion(urlModelo, urlMotor);
  const bitmap = await createImageBitmap(imagen);
  try {
    // 1. La IA ve una copia de 1024×1024.
    const lienzo = new OffscreenCanvas(LADO_MODELO, LADO_MODELO);
    const g = lienzo.getContext("2d", { willReadFrequently: true });
    if (!g) throw new Error("Sin contexto 2D");
    g.drawImage(bitmap, 0, 0, LADO_MODELO, LADO_MODELO);
    const pixeles = g.getImageData(0, 0, LADO_MODELO, LADO_MODELO).data;
    entrada = prepararEntrada(pixeles, LADO_MODELO, entrada);

    const tensor = new ort.Tensor("float32", entrada, [1, 3, LADO_MODELO, LADO_MODELO]);
    const resultado = await s.run({ [s.inputNames[0]]: tensor });
    const salida = resultado[s.outputNames[0]];
    const alfa = rellenarHuecos(
      mascaraNitida(salida.data as Float32Array),
      LADO_MODELO,
      LADO_MODELO,
    );
    salida.dispose?.();

    // 2. La máscara se estira al tamaño de la imagen y se usa de recorte.
    const mascara = new OffscreenCanvas(LADO_MODELO, LADO_MODELO);
    const mg = mascara.getContext("2d");
    if (!mg) throw new Error("Sin contexto 2D");
    const datos = mg.createImageData(LADO_MODELO, LADO_MODELO);
    for (let i = 0; i < alfa.length; i++) datos.data[i * 4 + 3] = alfa[i];
    mg.putImageData(datos, 0, 0);

    const { ancho, alto } = medidaDeSalida(bitmap.width, bitmap.height, ladoMax);
    const final = new OffscreenCanvas(ancho, alto);
    const fg = final.getContext("2d");
    if (!fg) throw new Error("Sin contexto 2D");
    fg.imageSmoothingQuality = "high";
    fg.drawImage(mascara, 0, 0, ancho, alto);
    fg.globalCompositeOperation = "source-in";
    fg.drawImage(bitmap, 0, 0, ancho, alto);

    const png = await final.convertToBlob({ type: "image/png" });
    return { png, ancho, alto, dibujo: proporcionDibujo(alfa) };
  } finally {
    bitmap.close();
  }
}

self.onmessage = async (evento: MessageEvent<MensajeAlWorker>) => {
  const m = evento.data;
  const responder = (r: RespuestaDelWorker) => self.postMessage(r);
  try {
    if (m.tipo === "precargar") {
      await abrirSesion(m.urlModelo, m.urlMotor);
      responder({ tipo: "listo", id: m.id });
      return;
    }
    const inicio = performance.now();
    const r = await recortar(m.imagen, m.ladoMax, m.urlModelo, m.urlMotor);
    responder({ tipo: "recorte", id: m.id, ...r, ms: Math.round(performance.now() - inicio) });
  } catch (error) {
    responder({
      tipo: "error",
      id: m.id,
      motivo: error instanceof Error ? error.message : String(error),
    });
  }
};
