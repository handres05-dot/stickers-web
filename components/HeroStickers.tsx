import styles from "./HeroStickers.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";

// Notas sueltas sobre la banda oscura del hero, con el mismo lenguaje que
// ya usa el resto de la tienda (piel-cuaderno.css): tarjeta con troquel y
// sombra dura, cinta washi en la esquina, rótulo a mano. No inventan un
// segundo sistema de "stickers" — reutilizan el que ya existe.
export async function HeroStickers() {
  const ca = (await idiomaActual()) === "ca";
  return (
    <div className={styles.capa} aria-hidden="true">
      <p className={`tarjeta ${styles.nota} ${styles.a}`}>{ca ? "100% vinil" : "100% vinílico"}</p>
      <p className={`tarjeta ${styles.nota} ${styles.b}`}>{ca ? "Resisteix l'aigua" : "Resiste al agua"}</p>
      <p className={`tarjeta ${styles.nota} ${styles.c}`}>{ca ? "Enviament 24–48 h" : "Envío 24–48h"}</p>
    </div>
  );
}
