"use client";

import { useEffect, useState } from "react";
import styles from "./Cartel.module.css";

/**
 * Cartel que confirma una elección del cliente (Julio, 29-11-2026).
 *
 * Las decisiones que cambian el sticker —el material, quitar el fondo, el
 * borde— se tomaban con un cambio pequeño en pantalla y pasaban
 * desapercibidas. El cartel las dice con todas las letras, en el degradado
 * de la marca, y se va solo: confirma sin quedarse estorbando.
 *
 * Es solo un aviso: no hace nada por su cuenta y nada depende de él.
 */

/** Lo que se ve y cuántas veces se ha pedido, para repetir el mismo texto. */
export type Elegido = { texto: string; destacado: string; clave: number } | null;

const DURACION_MS = 2600;

export function Cartel({ elegido }: { elegido: Elegido }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!elegido) return;
    setVisible(true);
    const fin = setTimeout(() => setVisible(false), DURACION_MS);
    return () => clearTimeout(fin);
    // `clave` sube con cada elección, así que elegir dos veces lo mismo
    // vuelve a sacar el cartel.
  }, [elegido?.clave, elegido]);

  return (
    // Siempre en el árbol y con aria-live: así el lector de pantalla
    // anuncia el cambio en vez de leer un bloque que aparece de la nada.
    <div className={styles.zona} aria-live="polite">
      {elegido && visible && (
        <p className={styles.cartel} key={elegido.clave}>
          <span>{elegido.texto}</span>{" "}
          <strong>{elegido.destacado}</strong>
        </p>
      )}
    </div>
  );
}
