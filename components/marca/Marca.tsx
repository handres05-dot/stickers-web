import styles from "./Marca.module.css";

/**
 * El logo de Visual: la palabra como una pegatina, con el contorno de
 * troquel y la sombra dura de identidad-visual.md. Es texto con la fuente
 * de la web, no una imagen: se ve nítido a cualquier tamaño y no hay que
 * rehacer un archivo si cambia el color.
 *
 * [PENDIENTE: cuando haya un logo diseñado, se cambia aquí y en ningún
 * otro sitio.]
 */
export function Marca({ grande = false }: { grande?: boolean }) {
  return (
    <span className={`${styles.marca} ${grande ? styles.grande : ""}`}>
      Visual<span className={styles.punto} aria-hidden="true" />
    </span>
  );
}
