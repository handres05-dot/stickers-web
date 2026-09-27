import styles from "./HeroStickers.module.css";

// Notas sueltas sobre la banda oscura del hero, con el mismo lenguaje que
// ya usa el resto de la tienda (piel-cuaderno.css): tarjeta con troquel y
// sombra dura, cinta washi en la esquina, rótulo a mano. No inventan un
// segundo sistema de "stickers" — reutilizan el que ya existe.
export function HeroStickers() {
  return (
    <div className={styles.capa} aria-hidden="true">
      <p className={`tarjeta ${styles.nota} ${styles.a}`}>100% vinílico</p>
      <p className={`tarjeta ${styles.nota} ${styles.b}`}>Resiste al agua</p>
      <p className={`tarjeta ${styles.nota} ${styles.c}`}>Envío 24–48h</p>
    </div>
  );
}
