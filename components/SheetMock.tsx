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
        <defs>
          <linearGradient id="luz-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#00b8f5" />
            <stop offset="1" stopColor="#7a5cff" />
          </linearGradient>
          <linearGradient id="luz-b" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7a5cff" />
            <stop offset="1" stopColor="#ff2bd6" />
          </linearGradient>
          <linearGradient id="luz-c" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#ff2bd6" />
            <stop offset="1" stopColor="#00b8f5" />
          </linearGradient>
        </defs>
        {PIEZAS.map((pieza, i) => (
          <g key={i}>
            <rect
              x={pieza.x - 2}
              y={pieza.y - 2}
              width={pieza.w + 4}
              height={pieza.h + 4}
              rx={pieza.r + 2}
              className={styles.perforado}
            />
            <rect
              x={pieza.x + 1}
              y={pieza.y + 1}
              width={pieza.w - 2}
              height={pieza.h - 2}
              rx={pieza.r}
              className={`${styles.pieza} ${styles[`tono_${pieza.tono}`]}`}
            />
          </g>
        ))}
      </svg>
      <p className={`dato ${styles.pie}`}>
        {ca ? `Full gran · separació ${SEPARACION_MM} mm` : `Hoja grande · separación ${SEPARACION_MM} mm`}
      </p>
    </div>
  );
}
