import type { ReactNode } from "react";
import styles from "./ColeccionStickers.module.css";

/**
 * El montón de stickers del escaparate: dibujos troquelados, con su borde
 * blanco y su sombra, apilados y girados como en la mesa del taller.
 *
 * Es adorno y nada más: va dentro de un `aria-hidden`, no lleva texto que
 * leer y no se puede pulsar. Son SVG planos escritos a mano —ni imágenes
 * ni librerías—, así que pesan unos pocos kilobytes y se ven nítidos a
 * cualquier tamaño.
 *
 * Cada sticker se dibuja dos veces: primero todas sus piezas con un trazo
 * blanco gordo (el troquel, el borde que deja la cuchilla) y luego las
 * mismas piezas en color. Por eso el `viewBox` sobresale del lienzo: el
 * borde blanco necesita sitio por fuera. Y por eso el orden de las piezas
 * importa: la última tapa el contorno de las anteriores.
 */

type Pieza = { d: string; relleno: string };
type Sticker = { nombre: string; cuerpo: Pieza[]; detalles?: ReactNode };

const TINTA = "#2b2320";
const CREMA = "#fffdf8";

/** Un círculo como dos medios arcos: los arcos de casi 360° salen
 *  impredecibles según el navegador. */
function circulo(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy} A${r} ${r} 0 0 1 ${cx - r} ${cy} Z`;
}

const FANTASMA: Sticker = {
  nombre: "fantasma",
  cuerpo: [
    {
      d: "M18 84 L18 44 A32 32 0 0 1 82 44 L82 84 Q74 95 66 85 Q58 75 50 85 Q42 95 34 85 Q26 75 18 84 Z",
      relleno: CREMA,
    },
  ],
  detalles: (
    <>
      <ellipse cx="38" cy="50" rx="5" ry="7" fill={TINTA} />
      <ellipse cx="63" cy="50" rx="5" ry="7" fill={TINTA} />
      <ellipse cx="28" cy="62" rx="6" ry="4" fill="#ff9d9d" opacity="0.9" />
      <ellipse cx="73" cy="62" rx="6" ry="4" fill="#ff9d9d" opacity="0.9" />
      <path d="M44 62 Q50 70 57 62" fill="none" stroke={TINTA} strokeWidth="3.2" strokeLinecap="round" />
    </>
  ),
};

const GATO: Sticker = {
  nombre: "gato",
  cuerpo: [
    { d: "M25 38 L19 8 L47 23 Z", relleno: "#ff9f45" },
    { d: "M75 38 L81 8 L53 23 Z", relleno: "#ff9f45" },
    { d: circulo(50, 54, 30), relleno: "#ff9f45" },
  ],
  detalles: (
    <>
      <path d="M28 20 L26 32 L37 26 Z" fill="#ff7aa2" />
      <path d="M72 20 L74 32 L63 26 Z" fill="#ff7aa2" />
      <path
        d="M33 50 Q39 42 45 50 M55 50 Q61 42 67 50"
        fill="none"
        stroke={TINTA}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M45 62 L55 62 L50 68 Z" fill="#ff7aa2" stroke={TINTA} strokeWidth="2" strokeLinejoin="round" />
      <path
        d="M50 68 Q44 75 38 70 M50 68 Q56 75 62 70"
        fill="none"
        stroke={TINTA}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M13 54 L29 56 M13 66 L29 64 M87 54 L71 56 M87 66 L71 64"
        fill="none"
        stroke={TINTA}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
};

const COHETE: Sticker = {
  nombre: "cohete",
  cuerpo: [
    { d: "M38 78 Q50 102 62 78 Q50 86 38 78 Z", relleno: "#ffc53d" },
    { d: "M33 54 L15 79 L33 72 Z", relleno: "#ff6b2c" },
    { d: "M67 54 L85 79 L67 72 Z", relleno: "#ff6b2c" },
    { d: "M50 5 C66 21, 72 48, 69 70 Q50 78 31 70 C28 48, 34 21, 50 5 Z", relleno: CREMA },
  ],
  detalles: (
    <>
      <circle cx="50" cy="35" r="11" fill="#6fd0ff" stroke={TINTA} strokeWidth="3.2" />
      <path d="M43 31 Q47 26 52 27" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M33 59 Q50 65 67 59" fill="none" stroke={TINTA} strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="68" r="3" fill="#ff6b2c" />
    </>
  ),
};

const CALAVERA: Sticker = {
  nombre: "calavera",
  cuerpo: [
    {
      d: "M50 9 C73 9, 85 26, 85 45 C85 57, 79 65, 71 70 L71 80 Q71 89 62 89 L38 89 Q29 89 29 80 L29 70 C21 65, 15 57, 15 45 C15 26, 27 9, 50 9 Z",
      relleno: "#fdf4ff",
    },
  ],
  detalles: (
    <>
      <ellipse cx="35" cy="44" rx="10" ry="11" fill={TINTA} />
      <ellipse cx="65" cy="44" rx="10" ry="11" fill={TINTA} />
      <circle cx="38" cy="41" r="3" fill="#c084fc" />
      <circle cx="68" cy="41" r="3" fill="#6fd0ff" />
      <path d="M50 56 L45 65 L55 65 Z" fill={TINTA} />
      <path d="M29 73 L71 73" fill="none" stroke={TINTA} strokeWidth="3" strokeLinecap="round" />
      <path
        d="M41 74 L41 86 M50 74 L50 88 M59 74 L59 86"
        fill="none"
        stroke={TINTA}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
};

const ARCOIRIS: Sticker = {
  nombre: "arcoiris",
  cuerpo: [
    { d: "M6 80 A44 44 0 0 1 94 80 L84 80 A34 34 0 0 0 16 80 Z", relleno: "#ff6b2c" },
    { d: "M16 80 A34 34 0 0 1 84 80 L74 80 A24 24 0 0 0 26 80 Z", relleno: "#ffc53d" },
    { d: "M26 80 A24 24 0 0 1 74 80 L64 80 A14 14 0 0 0 36 80 Z", relleno: "#4ecb8e" },
    { d: "M6 95 Q-1 95 -1 87 Q-1 79 8 80 Q10 70 20 73 Q31 71 32 83 Q39 84 38 90 Q38 95 31 95 Z", relleno: CREMA },
    {
      d: "M94 95 Q101 95 101 87 Q101 79 92 80 Q90 70 80 73 Q69 71 68 83 Q61 84 62 90 Q62 95 69 95 Z",
      relleno: CREMA,
    },
  ],
  detalles: (
    <>
      <circle cx="14" cy="86" r="2.4" fill={TINTA} />
      <circle cx="24" cy="86" r="2.4" fill={TINTA} />
      <path d="M15 90 Q19 93 23 90" fill="none" stroke={TINTA} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
};

const RAYO: Sticker = {
  nombre: "rayo",
  cuerpo: [{ d: "M58 4 L22 54 L45 57 L36 96 L78 40 L53 37 Z", relleno: "#ffc53d" }],
  detalles: <path d="M50 18 L34 50" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.8" />,
};

const CORAZON: Sticker = {
  nombre: "corazon",
  cuerpo: [
    {
      d: "M50 90 C16 66, 6 44, 19 29 C32 14, 48 23, 50 36 C52 23, 68 14, 81 29 C94 44, 84 66, 50 90 Z",
      relleno: "#ff7aa2",
    },
  ],
  detalles: (
    <path d="M30 36 Q27 44 30 52" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
  ),
};

const FURGONETA: Sticker = {
  nombre: "furgoneta",
  cuerpo: [
    { d: "M22 19 L78 27 L76 33 L24 25 Z", relleno: "#ff6b2c" },
    {
      d: "M8 72 L8 48 C8 42 12 38 18 37 L32 35 L43 23 C45 20 48 19 51 19 L80 19 C86 19 90 23 90 29 L90 72 Z",
      relleno: "#2bb3a3",
    },
    { d: circulo(28, 82, 11), relleno: "#3a3330" },
    { d: circulo(72, 82, 11), relleno: "#3a3330" },
  ],
  detalles: (
    <>
      <path d="M8 60 L90 60" fill="none" stroke={TINTA} strokeWidth="3" />
      <rect x="15" y="41" width="22" height="15" rx="4" fill="#cfefff" stroke={TINTA} strokeWidth="3" />
      <rect x="44" y="28" width="18" height="16" rx="4" fill="#cfefff" stroke={TINTA} strokeWidth="3" />
      <rect x="67" y="28" width="18" height="16" rx="4" fill="#cfefff" stroke={TINTA} strokeWidth="3" />
      <circle cx="28" cy="82" r="4.5" fill={CREMA} />
      <circle cx="72" cy="82" r="4.5" fill={CREMA} />
    </>
  ),
};

const HELADO: Sticker = {
  nombre: "helado",
  cuerpo: [
    { d: "M34 54 L66 54 L50 97 Z", relleno: "#e8a74a" },
    { d: circulo(39, 42, 17), relleno: "#ff7aa2" },
    { d: circulo(62, 45, 15), relleno: "#8fe0c0" },
  ],
  detalles: (
    <>
      <path d="M40 60 L50 76 M60 60 L50 76 M44 69 L56 69" fill="none" stroke={TINTA} strokeWidth="2.2" opacity="0.6" />
      <circle cx="33" cy="36" r="3" fill="#fff" opacity="0.8" />
      <circle cx="56" cy="30" r="5" fill="#d9342b" stroke={TINTA} strokeWidth="2.4" />
    </>
  ),
};

const ESTRELLA: Sticker = {
  nombre: "estrella",
  cuerpo: [{ d: "M50 5 L62 36 L95 40 L70 61 L77 95 L50 78 L23 95 L30 61 L5 40 L38 36 Z", relleno: "#ffc53d" }],
  detalles: (
    <>
      <circle cx="42" cy="47" r="3.2" fill={TINTA} />
      <circle cx="58" cy="47" r="3.2" fill={TINTA} />
      <path d="M43 57 Q50 64 57 57" fill="none" stroke={TINTA} strokeWidth="3.2" strokeLinecap="round" />
    </>
  ),
};

/** Dónde va cada uno, de qué tamaño y cuánto gira. En porcentaje: el montón
 *  se encoge con su hueco sin descolocarse. */
type Puesto = {
  sticker: Sticker;
  izquierda: number;
  arriba: number;
  ancho: number;
  giro: number;
  retardo: number;
};

const MONTON: Puesto[] = [
  { sticker: COHETE, izquierda: 1, arriba: 2, ancho: 30, giro: -12, retardo: 0 },
  { sticker: GATO, izquierda: 31, arriba: 0, ancho: 33, giro: 7, retardo: 0.8 },
  { sticker: CALAVERA, izquierda: 68, arriba: 4, ancho: 30, giro: 14, retardo: 1.6 },
  { sticker: RAYO, izquierda: 23, arriba: 32, ancho: 18, giro: -8, retardo: 2.1 },
  { sticker: FANTASMA, izquierda: -2, arriba: 37, ancho: 28, giro: 9, retardo: 1.2 },
  { sticker: FURGONETA, izquierda: 35, arriba: 35, ancho: 39, giro: -6, retardo: 0.4 },
  { sticker: ARCOIRIS, izquierda: 71, arriba: 43, ancho: 29, giro: 10, retardo: 2.4 },
  { sticker: CORAZON, izquierda: 7, arriba: 67, ancho: 23, giro: -14, retardo: 1.9 },
  { sticker: HELADO, izquierda: 31, arriba: 64, ancho: 25, giro: 11, retardo: 0.9 },
  { sticker: ESTRELLA, izquierda: 58, arriba: 70, ancho: 26, giro: -16, retardo: 2.8 },
];

function Dibujo({ sticker }: { sticker: Sticker }) {
  return (
    <svg className={styles.dibujo} viewBox="-12 -12 124 124" aria-hidden="true">
      {/* El troquel: el mismo contorno con un trazo blanco gordo debajo. */}
      <g className={styles.troquel}>
        {sticker.cuerpo.map((pieza, i) => (
          <path key={`t${i}`} d={pieza.d} />
        ))}
      </g>
      <g className={styles.contorno}>
        {sticker.cuerpo.map((pieza, i) => (
          <path key={`c${i}`} d={pieza.d} fill={pieza.relleno} />
        ))}
      </g>
      {sticker.detalles}
    </svg>
  );
}

export function ColeccionStickers() {
  return (
    <div className={styles.monton} aria-hidden="true">
      {MONTON.map((puesto, i) => (
        <span
          key={`${puesto.sticker.nombre}-${i}`}
          className={styles.sticker}
          style={
            {
              left: `${puesto.izquierda}%`,
              top: `${puesto.arriba}%`,
              width: `${puesto.ancho}%`,
              "--giro": `${puesto.giro}deg`,
              "--retardo": `${puesto.retardo}s`,
            } as React.CSSProperties
          }
        >
          <Dibujo sticker={puesto.sticker} />
        </span>
      ))}

      {/* Chispas sueltas entre los stickers, como en una lámina de pegatinas. */}
      <span className={`${styles.chispa} ${styles.chispa1}`}>✦</span>
      <span className={`${styles.chispa} ${styles.chispa2}`}>✦</span>
      <span className={`${styles.chispa} ${styles.chispa3}`}>✧</span>
      <span className={`${styles.chispa} ${styles.chispa4}`}>✦</span>
    </div>
  );
}
