"use client";

import { useEffect, useRef } from "react";
import styles from "./HeroVideo.module.css";

/**
 * El vídeo de la portada: una pared de stickers de colores dentro del mismo
 * marco de hoja que antes llevaba el pliego dibujado.
 *
 * Va en el contenedor (`public/video`) y no en Cloudinary a propósito: son
 * 1,6 MB que no cambian nunca, así se sirven desde el mismo sitio que la
 * página, sin una conexión más al cargar y sin depender de otro servicio
 * para que la portada se vea entera.
 *
 * Es cliente solo por el respeto a `prefers-reduced-motion`: a quien pide en
 * su sistema que nada se mueva le dejamos el primer fotograma quieto, que es
 * justo lo que ya hace el aviso de espera del editor.
 */
export function HeroVideo({ pie }: { pie: string }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const elemento = video.current;
    if (!elemento) return;

    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => {
      if (quieto.matches) {
        elemento.pause();
        elemento.currentTime = 0;
      } else {
        // Safari puede negarse (ahorro de batería): entonces se queda la
        // imagen de portada, que ya es el primer fotograma.
        void elemento.play().catch(() => {});
      }
    };

    aplicar();
    quieto.addEventListener("change", aplicar);
    return () => quieto.removeEventListener("change", aplicar);
  }, []);

  return (
    <div className={styles.envoltura}>
      <div className={styles.hoja}>
        <video
          ref={video}
          className={styles.video}
          src="/video/portada-stickers.mp4"
          poster="/video/portada-stickers.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
        />
      </div>
      <p className={`dato ${styles.pie}`}>{pie}</p>
    </div>
  );
}
