import styles from "./BarraAviso.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";

/**
 * La tira oscura de arriba: el recorrido del pedido en tres golpes, para que
 * se entienda qué es esto antes de leer el titular.
 *
 * Son hechos del producto, no reclamos: ni plazos, ni portes gratis, ni
 * descuentos. Si algún día hay un aviso de verdad (vacaciones, una fecha
 * tope), se cambia aquí y en ningún otro sitio.
 */
const TEXTOS = {
  es: ["Subes tu dibujo", "Lo cortamos por la silueta", "Te llega a casa"],
  ca: ["Puges el teu dibuix", "El tallem per la silueta", "T'arriba a casa"],
};

export async function BarraAviso() {
  const pasos = TEXTOS[await idiomaActual()];
  return (
    <div className={styles.barra}>
      <p className={styles.tira}>
        {pasos.map((paso, i) => (
          <span key={paso} className={styles.paso}>
            {i > 0 && (
              <span className={styles.separador} aria-hidden="true">
                ✦
              </span>
            )}
            {paso}
          </span>
        ))}
      </p>
    </div>
  );
}
