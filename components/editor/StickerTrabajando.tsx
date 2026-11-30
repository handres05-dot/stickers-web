// Compañía para los avisos de espera del editor ("Subiendo tu imagen…",
// "Aplicando el cambio…", "Preparando tu imagen…"). Mientras el servidor
// trabaja no hay nada que mirar y la espera se hace larga: aquí la
// cuchilla da la vuelta al contorno de una estrella, va dejando la línea
// de corte y, al cerrarla, la pieza salta. Es lo que de verdad pasa con
// un pedido, contado en dos segundos y medio.
//
// Sin librerías: un SVG plano y tres animaciones de CSS. Es decoración,
// no información: va con aria-hidden y el texto de al lado sigue
// diciéndolo todo. Quien tenga el sistema en "menos movimiento" ve la
// estrella ya recortada y quieta.

import styles from "./StickerTrabajando.module.css";

/** Contorno de la pieza. El mismo camino lo recorre la cuchilla
 *  (`offset-path` en el módulo CSS): si se cambia aquí, cambiar allí. */
const CONTORNO =
  "M24.0 11.5 L27.64 20.48 L37.31 21.17 L29.9 27.42 L32.23 36.83 L24.0 31.7 L15.77 36.83 L18.1 27.42 L10.69 21.17 L20.36 20.48 Z";

type Props = { className?: string };

export function StickerTrabajando({ className }: Props) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={56}
      height={56}
      fill="none"
      className={`${styles.dibujo} ${className ?? ""}`}
      aria-hidden="true"
    >
      {/* Pieza y línea de corte saltan juntas cuando el corte se cierra. */}
      <g className={styles.troquel}>
        <path d={CONTORNO} className={styles.pieza} strokeLinejoin="round" strokeWidth="1" />
        {/* `pathLength="100"` deja el contorno medido en centésimas, así el
            trazo se dibuja con un dashoffset de 100 a 0 sin tener que saber
            cuánto mide de verdad. */}
        <path
          d={CONTORNO}
          pathLength="100"
          className={styles.corte}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeWidth="2"
        />
      </g>
      <circle r="2.6" className={styles.cuchilla} />
    </svg>
  );
}
