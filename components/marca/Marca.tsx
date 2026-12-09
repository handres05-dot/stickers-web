import styles from "./Marca.module.css";

/**
 * El logo de Visual: el nombre con el símbolo de marca registrada y, debajo,
 * el subtítulo técnico del taller (identidad-visual.md v4, Atelier Suizo).
 *
 * Es texto con la letra de la web, no una imagen: se ve nítido a cualquier
 * tamaño y no hay que rehacer un archivo si cambia el color.
 *
 * [PENDIENTE: cuando haya un logo diseñado, se cambia aquí y en ningún
 * otro sitio.]
 */
export function Marca({ grande = false }: { grande?: boolean }) {
  return (
    <span className={`${styles.marca} ${grande ? styles.grande : ""}`}>
      <span className={styles.nombre}>
        Visual<span className={styles.registro} aria-hidden="true">®</span>
      </span>
      <span className={styles.subtitulo} aria-hidden="true">
        Taller de stickers · Barcelona
      </span>
    </span>
  );
}
