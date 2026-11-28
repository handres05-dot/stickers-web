import styles from "./SheetMock.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";
import { SEPARACION_MM } from "@/lib/packing";

// Ilustración de un pliego con piezas de tamaños distintos acomodadas,
// que es exactamente lo que hace el editor.
const PIEZAS = [
  { x: 6, y: 6, w: 78, h: 78, r: 14, tono: "a" },
  { x: 90, y: 6, w: 52, h: 52, r: 10, tono: "b" },
  { x: 148, y: 6, w: 52, h: 52, r: 10, tono: "c" },
  { x: 206, y: 6, w: 85, h: 85, r: 16, tono: "b" },
  { x: 90, y: 64, w: 52, h: 52, r: 10, tono: "c" },
  { x: 148, y: 64, w: 52, h: 52, r: 10, tono: "a" },
  { x: 6, y: 90, w: 78, h: 78, r: 14, tono: "c" },
  { x: 206, y: 97, w: 85, h: 85, r: 16, tono: "a" },
  { x: 90, y: 122, w: 110, h: 46, r: 12, tono: "b" },
];

export async function SheetMock() {
  const ca = (await idiomaActual()) === "ca";
  return (
    <div className={styles.envoltura} aria-hidden="true">
      <svg viewBox="0 0 297 200" className={styles.hoja} role="presentation">
        <rect x="0" y="0" width="297" height="200" fill="var(--papel)" />
        {PIEZAS.map((pieza, i) => (
          <rect
            key={i}
            x={pieza.x}
            y={pieza.y}
            width={pieza.w}
            height={pieza.h}
            rx={pieza.r}
            className={`${styles.pieza} ${styles[`tono_${pieza.tono}`]}`}
          />
        ))}
      </svg>
      <p className={`dato ${styles.pie}`}>
        {ca ? `Full gran · separació ${SEPARACION_MM} mm` : `Hoja grande · separación ${SEPARACION_MM} mm`}
      </p>
    </div>
  );
}
