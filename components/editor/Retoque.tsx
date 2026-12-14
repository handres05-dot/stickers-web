"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./Retoque.module.css";
import { ControlPasos } from "./ControlPasos";
import { StickerTrabajando } from "./StickerTrabajando";
import {
  IconoDeshacer,
  IconoGoma,
  IconoRetocar,
  IconoVarita,
  IconoVolverAlOriginal,
} from "./iconos";
import type { DisenoEditor } from "./diseno";
import {
  GOMA_INICIAL_MM,
  GOMA_MAX_MM,
  GOMA_MIN_MM,
  PESO_MAXIMO_RETOQUE,
  medidaDeTrabajo,
  puntoEnLienzo,
  radioEnPixeles,
  type Accion,
  type Medida,
  type Modo,
  type Punto,
  type Trazo,
} from "@/lib/retoque/lienzo";
import {
  TOLERANCIA_INICIAL,
  TOLERANCIA_MAX,
  TOLERANCIA_MIN,
  cuantosBorra,
  mascaraDeVarita,
} from "@/lib/retoque/varita";
import { LADO_AVISO_PX, avisoDeTroquel, type AvisoTroquel } from "@/lib/retoque/aviso";

/**
 * La goma de borrar a mano (FR-031).
 *
 * El recorte automático falla a veces y deja medio dibujo, o se come algo
 * que hacía falta. Aquí el cliente lo arregla: borra lo que sobró y
 * recupera lo que se perdió.
 *
 * Son dos maneras de señalar lo mismo. La **goma** va a mano, y sirve
 * para rematar. La **varita** va por color: se pincha en el fondo y se va
 * la mancha de ese color (Julio, 29-11-2026, porque el recorte automático
 * deja el fondo puesto en dibujos pixelados y capturas de pantalla).
 *
 * Lo que se ve es el original con una máscara encima. Borrar abre un
 * agujero en la máscara y recuperar lo tapa, así que volver atrás sale
 * exacto y no hay que guardar píxeles de nada. Las acciones se guardan en
 * una lista, y deshacer es repintar la máscara sin la última.
 *
 * El encaje de la imagen en su hueco lo hace el navegador con
 * `aspect-ratio`, y la posición del dedo se mide en el momento de tocar.
 * Se hizo antes midiendo el hueco con un `ResizeObserver` y guardándolo en
 * el estado, y bastaba con que esa medida llegara tarde para que la goma
 * no pintara nada: aquí no hay nada que pueda llegar tarde.
 */

type Props = {
  diseno: DisenoEditor;
  /** La imagen tal y como se está viendo, con sus herramientas aplicadas. */
  url: string;
  guardando: boolean;
  onGuardar: (png: File) => void;
  onVolverAlOriginal: () => void;
  onCerrar: () => void;
};

export function Retoque({
  diseno,
  url,
  guardando,
  onGuardar,
  onVolverAlOriginal,
  onCerrar,
}: Props) {
  const t = TEXTOS_EDITOR[useIdioma()];
  const vistaRef = useRef<HTMLCanvasElement>(null);
  const origenRef = useRef<HTMLCanvasElement | null>(null);
  const mascaraRef = useRef<HTMLCanvasElement | null>(null);
  const trazoRef = useRef<Trazo | null>(null);
  /** Los píxeles del original, que es con lo que mira la varita. */
  const pixelesRef = useRef<ImageData | null>(null);

  const [medida, setMedida] = useState<Medida | null>(null);
  const [herramienta, setHerramienta] = useState<Modo | "varita">("varita");
  const [gomaMm, setGomaMm] = useState(GOMA_INICIAL_MM);
  const [tolerancia, setTolerancia] = useState(TOLERANCIA_INICIAL);
  const [nota, setNota] = useState<string | null>(null);
  const [acciones, setAcciones] = useState<Accion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<AvisoTroquel | null>(null);

  /** El original recortado por la máscara: lo que el cliente está viendo. */
  const componer = useCallback((destino: HTMLCanvasElement) => {
    const origen = origenRef.current;
    const mascara = mascaraRef.current;
    const ctx = destino.getContext("2d");
    if (!origen || !mascara || !ctx) return;

    ctx.clearRect(0, 0, destino.width, destino.height);
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(origen, 0, 0, destino.width, destino.height);
    // Deja del original solo lo que la máscara tiene opaco.
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mascara, 0, 0, destino.width, destino.height);
    ctx.globalCompositeOperation = "source-over";
  }, []);

  const pintarVista = useCallback(() => {
    if (vistaRef.current) componer(vistaRef.current);
  }, [componer]);

  /**
   * Trae la imagen y prepara los lienzos.
   *
   * `crossOrigin` va **antes** de `src`, siempre. Puesto después, el
   * navegador ya ha pedido la imagen sin permiso y el lienzo queda
   * "manchado": a partir de ahí, sacar de él un archivo lanza y no hay
   * forma de recuperarse salvo recargar.
   */
  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);

    const imagen = new Image();
    imagen.crossOrigin = "anonymous";

    imagen.onload = () => {
      if (cancelado) return;

      const trabajo = medidaDeTrabajo(imagen.naturalWidth, imagen.naturalHeight);

      const origen = document.createElement("canvas");
      origen.width = trabajo.ancho;
      origen.height = trabajo.alto;
      const pincelOrigen = origen.getContext("2d", { willReadFrequently: true });
      pincelOrigen?.drawImage(imagen, 0, 0, trabajo.ancho, trabajo.alto);
      // Los píxeles se leen una sola vez: la varita los mira en cada
      // toque, y volver a pedirlos al lienzo cada vez se nota con el dedo.
      pixelesRef.current =
        pincelOrigen?.getImageData(0, 0, trabajo.ancho, trabajo.alto) ?? null;

      // La máscara arranca entera opaca: al principio se ve todo.
      const mascara = document.createElement("canvas");
      mascara.width = trabajo.ancho;
      mascara.height = trabajo.alto;
      const pincel = mascara.getContext("2d");
      if (pincel) {
        pincel.fillStyle = "#fff";
        pincel.fillRect(0, 0, trabajo.ancho, trabajo.alto);
      }

      origenRef.current = origen;
      mascaraRef.current = mascara;

      // El lienzo que se ve se dimensiona aquí mismo, con la imagen ya en
      // la mano: así no hace falta esperar a ninguna otra medida.
      const vista = vistaRef.current;
      if (vista) {
        vista.width = trabajo.ancho;
        vista.height = trabajo.alto;
        componer(vista);
      }

      setMedida(trabajo);
      setAcciones([]);
      setAviso(null);
      setNota(null);
      setCargando(false);
    };

    imagen.onerror = () => {
      if (cancelado) return;
      setError(t.noAbre);
      setCargando(false);
    };

    imagen.src = url;

    return () => {
      cancelado = true;
    };
  }, [url, componer]);

  const radio = medida ? radioEnPixeles(gomaMm, diseno.anchoMm, medida.ancho) : 1;

  /**
   * Pinta un trazo en la máscara.
   *
   * No hace falta rellenar el hueco entre dos posiciones del dedo: el
   * lienzo une dos puntos lejanos con una línea continua de extremo
   * redondeado, que es justo el rastro de una goma.
   */
  const trazar = useCallback((trazo: Trazo) => {
    const mascara = mascaraRef.current;
    const ctx = mascara?.getContext("2d");
    if (!ctx || trazo.puntos.length === 0) return;

    ctx.lineWidth = trazo.radio * 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#fff";
    ctx.fillStyle = "#fff";
    // Borrar abre un agujero en la máscara; recuperar lo vuelve a tapar.
    ctx.globalCompositeOperation =
      trazo.modo === "borrar" ? "destination-out" : "source-over";

    if (trazo.puntos.length === 1) {
      // Un toque suelto no dibuja línea: hay que poner el punto a mano.
      const [punto] = trazo.puntos;
      ctx.beginPath();
      ctx.arc(punto.x, punto.y, trazo.radio, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(trazo.puntos[0].x, trazo.puntos[0].y);
      for (const punto of trazo.puntos.slice(1)) ctx.lineTo(punto.x, punto.y);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "source-over";
  }, []);

  /**
   * Un toque de varita: se va la mancha de color que hay bajo el dedo.
   *
   * La máscara se toca píxel a píxel, no con el pincel del lienzo: lo que
   * se borra no tiene forma de trazo, tiene la forma de la mancha.
   */
  const varita = useCallback(
    (accion: { punto: Punto; tolerancia: number }): number => {
      const pixeles = pixelesRef.current;
      const mascara = mascaraRef.current;
      const ctx = mascara?.getContext("2d", { willReadFrequently: true });
      if (!pixeles || !mascara || !ctx) return 0;

      const borrado = mascaraDeVarita(
        pixeles.data,
        pixeles.width,
        pixeles.height,
        accion.punto,
        accion.tolerancia,
      );

      const cuantos = cuantosBorra(borrado);
      if (cuantos === 0) return 0;

      const capa = ctx.getImageData(0, 0, mascara.width, mascara.height);
      for (let i = 0; i < borrado.length; i += 1) {
        if (borrado[i] === 0) continue;
        const alfa = i * 4 + 3;
        capa.data[alfa] = Math.round(capa.data[alfa] * (1 - borrado[i] / 255));
      }
      ctx.putImageData(capa, 0, 0);

      return cuantos;
    },
    [],
  );

  const aplicar = useCallback(
    (accion: Accion) => {
      if (accion.tipo === "varita") varita(accion);
      else trazar(accion);
    },
    [trazar, varita],
  );

  /** Rehace la máscara desde cero. Es lo que hace posible deshacer. */
  const rehacerMascara = useCallback(
    (lista: Accion[]) => {
      const mascara = mascaraRef.current;
      const ctx = mascara?.getContext("2d");
      if (!mascara || !ctx) return;

      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, mascara.width, mascara.height);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, mascara.width, mascara.height);

      for (const accion of lista) aplicar(accion);
      pintarVista();
    },
    [aplicar, pintarVista],
  );

  /**
   * Comprueba si el retoque deja el sticker sin silueta (FR-048).
   *
   * Se hace en pequeño a propósito: aquí solo interesa saber si el dibujo
   * sigue de una pieza, y a tamaño completo la cuenta tardaría lo bastante
   * como para notarse al levantar el dedo.
   */
  const revisarTroquel = useCallback(
    (trabajo: Medida) => {
      const escala = Math.min(1, LADO_AVISO_PX / Math.max(trabajo.ancho, trabajo.alto));
      const pequeno = document.createElement("canvas");
      pequeno.width = Math.max(1, Math.round(trabajo.ancho * escala));
      pequeno.height = Math.max(1, Math.round(trabajo.alto * escala));
      componer(pequeno);

      // De este lienzo solo se leen píxeles, y se leen cada vez que el
      // cliente levanta el dedo.
      const ctx = pequeno.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      const pixeles = ctx.getImageData(0, 0, pequeno.width, pequeno.height);
      setAviso(
        avisoDeTroquel(
          pixeles.data,
          pequeno.width,
          pequeno.height,
          diseno.anchoMm,
          diseno.altoMm,
        ),
      );
    },
    [componer, diseno.anchoMm, diseno.altoMm],
  );

  /**
   * Dónde ha tocado el dedo, en píxeles de la imagen.
   *
   * El lienzo se mide en el momento, no antes: así no hay ninguna medida
   * guardada que pueda quedarse vieja al girar el móvil o al desplazar la
   * página.
   */
  const puntoDelEvento = (evento: React.PointerEvent): Punto | null => {
    const vista = vistaRef.current;
    if (!vista || !medida) return null;

    const marco = vista.getBoundingClientRect();
    if (marco.width === 0 || marco.height === 0) return null;

    return puntoEnLienzo(
      { x: evento.clientX - marco.left, y: evento.clientY - marco.top },
      { izquierda: 0, arriba: 0, ancho: marco.width, alto: marco.height },
      medida,
    );
  };

  const cerrarTrazo = () => {
    const trazo = trazoRef.current;
    trazoRef.current = null;
    if (!trazo || !medida) return;

    setAcciones((previas) => [...previas, { tipo: "goma", ...trazo }]);
    revisarTroquel(medida);
  };

  const alPulsar = (evento: React.PointerEvent) => {
    if (cargando || guardando) return;
    const punto = puntoDelEvento(evento);
    if (!punto) return;

    // La varita es de un toque: no se arrastra, así que no abre trazo.
    if (herramienta === "varita") {
      if (!medida) return;
      const accion: Accion = { tipo: "varita", punto, tolerancia };
      if (varita(accion) === 0) {
        setNota(t.varitaNada);
        return;
      }
      setNota(null);
      pintarVista();
      setAcciones((previas) => [...previas, accion]);
      revisarTroquel(medida);
      return;
    }

    // Con la captura, el trazo sigue al dedo aunque se salga del lienzo.
    try {
      evento.currentTarget.setPointerCapture(evento.pointerId);
    } catch {
      // Si el navegador no la concede, se borra igual mientras el dedo no
      // se salga. No es motivo para no dejar pintar.
    }

    // Aquí la herramienta ya no puede ser la varita: sale arriba.
    trazoRef.current = { puntos: [punto], radio, modo: herramienta };
    trazar(trazoRef.current);
    pintarVista();
  };

  const alMover = (evento: React.PointerEvent) => {
    const trazo = trazoRef.current;
    if (!trazo) return;

    const punto = puntoDelEvento(evento);

    // Si el dedo se sale del dibujo se cierra el trazo aquí. Guardar el
    // hueco y seguir al volver dibujaría una raya recta de lado a lado.
    if (!punto) {
      cerrarTrazo();
      return;
    }

    const anterior = trazo.puntos.at(-1)!;
    trazo.puntos.push(punto);
    trazar({ ...trazo, puntos: [anterior, punto] });
    pintarVista();
  };

  const alSoltar = (evento: React.PointerEvent) => {
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) {
      evento.currentTarget.releasePointerCapture(evento.pointerId);
    }
    cerrarTrazo();
  };

  const sinTocar = acciones.length === 0;

  const deshacer = () => {
    if (!medida) return;
    const quedan = acciones.slice(0, -1);
    setAcciones(quedan);
    setNota(null);
    rehacerMascara(quedan);
    revisarTroquel(medida);
  };

  /**
   * Aplica el retoque y vuelve a la mesa de trabajo.
   *
   * Sin nada tocado no hay nada que subir: se vuelve sin más. Antes el
   * botón se quedaba apagado, y desde el móvil parecía que la pantalla no
   * tenía salida salvo cancelar (Julio, 14-12-2026).
   */
  const guardar = async () => {
    if (!medida) return;
    if (sinTocar) {
      onCerrar();
      return;
    }

    const png = await pngDeTrabajo(medida, componer);
    if (!png) {
      setError(t.noGuarda);
      return;
    }

    onGuardar(png);
  };

  return (
    <section className={styles.retoque} aria-label={t.retocarAMano}>
      <div className={`${styles.lienzo} ${styles.conCuadros}`}>
        {/*
          El encaje lo hace el navegador: con la proporción de la imagen y
          un tope del 100 %, el lienzo queda centrado y entero sin que haya
          que calcular nada.
        */}
        <canvas
          ref={vistaRef}
          className={styles.pintura}
          style={medida ? { aspectRatio: `${medida.ancho} / ${medida.alto}` } : undefined}
          onPointerDown={alPulsar}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
        />

        {cargando && (
          <p className={styles.estado}>
            <StickerTrabajando />
            <span>{t.preparando}</span>
          </p>
        )}
      </div>

      {/* FR-031: borrar lo que sobró y recuperar lo que se perdió. Las dos
          hacen falta: con la goma sola, pasarse no tiene arreglo. Y la
          varita delante, porque es la que resuelve el caso corriente:
          quitar un fondo de un color. */}
      <div className={styles.herramientas} role="group" aria-label={t.goma}>
        <button
          type="button"
          className={`herramienta ${styles.util} ${herramienta === "varita" ? "herramienta--activa" : ""}`}
          aria-pressed={herramienta === "varita"}
          disabled={cargando || guardando}
          onClick={() => setHerramienta("varita")}
        >
          <IconoVarita />
          <span>{t.varita}</span>
        </button>

        <button
          type="button"
          className={`herramienta ${styles.util} ${herramienta === "borrar" ? "herramienta--activa" : ""}`}
          aria-pressed={herramienta === "borrar"}
          disabled={cargando || guardando}
          onClick={() => setHerramienta("borrar")}
        >
          <IconoGoma />
          <span>{t.borrar}</span>
        </button>

        <button
          type="button"
          className={`herramienta ${styles.util} ${herramienta === "recuperar" ? "herramienta--activa" : ""}`}
          aria-pressed={herramienta === "recuperar"}
          disabled={cargando || guardando}
          onClick={() => setHerramienta("recuperar")}
        >
          <IconoRetocar />
          <span>{t.recuperar}</span>
        </button>

        <button
          type="button"
          className={`herramienta ${styles.util}`}
          disabled={sinTocar || cargando || guardando}
          onClick={deshacer}
        >
          <IconoDeshacer />
          <span>{t.deshacer}</span>
        </button>

        {/* Solo si hay adónde volver: un botón que no hace nada estorba. */}
        {diseno.publicIdOriginal && (
          <button
            type="button"
            className={`herramienta ${styles.util}`}
            disabled={guardando}
            onClick={onVolverAlOriginal}
          >
            <IconoVolverAlOriginal />
            <span>{t.original}</span>
          </button>
        )}
      </div>

      {/* Cada herramienta trae su propio ajuste, y solo el suyo: un
          control que no hace nada ahora mismo es un control que estorba. */}
      <div className={styles.ajustes}>
        {herramienta === "varita" ? (
          <>
            <ControlPasos
              titulo={t.tolerancia}
              valor={tolerancia}
              unidad="%"
              min={TOLERANCIA_MIN}
              max={TOLERANCIA_MAX}
              paso={1}
              decimales={0}
              deshabilitado={cargando || guardando}
              etiquetaMenos={t.toleranciaMenos}
              etiquetaMas={t.toleranciaMas}
              onCambiar={setTolerancia}
            />
            <p className={styles.ayuda}>{t.varitaAyuda}</p>
          </>
        ) : (
          <ControlPasos
            titulo={t.tamanoGoma}
            valor={gomaMm}
            unidad="mm"
            min={GOMA_MIN_MM}
            max={GOMA_MAX_MM}
            paso={0.5}
            decimales={1}
            deshabilitado={cargando || guardando}
            etiquetaMenos={t.gomaFina}
            etiquetaMas={t.gomaGruesa}
            onCambiar={setGomaMm}
          />
        )}
      </div>

      {nota && (
        <p className={styles.ayuda} role="status">
          {nota}
        </p>
      )}

      {/* El aviso que evita la sorpresa al abrir el paquete: el plóter
          corta siguiendo la transparencia, así que borrar por el medio
          convierte el sticker en un cuadrado (FR-048). */}
      {aviso && (
        <p className={styles.troquel} role="status">
          {aviso.clase === "vacio"
            ? t.troquelVacio
            : aviso.clase === "partido"
              ? t.troquelPartido(aviso.trozos)
              : t.troquelPequeno}
        </p>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.cierre}>
        <button
          type="button"
          className="boton boton--secundario"
          disabled={guardando}
          onClick={onCerrar}
        >
          {t.cancelar}
        </button>

        <button
          type="button"
          className="boton"
          disabled={cargando || guardando}
          onClick={guardar}
        >
          {guardando ? t.guardando : t.guardarRetoque}
        </button>
      </div>
    </section>
  );
}

/**
 * El PNG final, a tamaño de trabajo.
 *
 * Si sale demasiado pesado se rehace más pequeño en vez de fallar: una
 * subida rechazada después de que el cliente haya borrado con cuidado es
 * lo peor que puede pasar aquí. Incluso a la mitad quedan de sobra los
 * 250 ppp que necesita la imprenta.
 */
async function pngDeTrabajo(
  medida: Medida,
  componer: (destino: HTMLCanvasElement) => void,
): Promise<File | null> {
  for (const escala of [1, 0.6]) {
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, Math.round(medida.ancho * escala));
    lienzo.height = Math.max(1, Math.round(medida.alto * escala));
    componer(lienzo);

    const blob = await new Promise<Blob | null>((listo) =>
      lienzo.toBlob(listo, "image/png"),
    );

    if (!blob) return null;
    if (blob.size <= PESO_MAXIMO_RETOQUE) {
      return new File([blob], "retoque.png", { type: "image/png" });
    }
  }

  return null;
}
