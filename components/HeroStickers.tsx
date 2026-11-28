import styles from "./HeroStickers.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";

// Notas sueltas alrededor del hero. Reutilizan .tarjeta (hilo gris y
// reflejo de luz arriba) en vez de inventar un segundo sistema.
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
