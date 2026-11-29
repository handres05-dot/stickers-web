import styles from "./SheetMock.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";
import { SEPARACION_MM } from "@/lib/packing";

// Siluetas reconocibles para el pliego de muestra: lo que el cliente se
// pega encima, según la propia entradilla (portátil, móvil, botella o lo
// que se le ocurra). Cada icono vive en una caja local de 100x100 y se
// coloca a su tamaño con translate+scale, así que un único trazo sirve
// para el troquel y, agrandado, para el perforado de alrededor.
type IconProps = { className?: string };

function IconPortatil({ className }: IconProps) {
  return (
    <>
      <rect x="10" y="10" width="80" height="48" rx="6" className={className} />
      <path d="M2 64h96l-8 10H10z" className={className} />
    </>
  );
}

function IconMovil({ className }: IconProps) {
  return (
    <>
      <rect x="27" y="4" width="46" height="92" rx="10" className={className} />
      <path d="M44 14h12" className={className} />
      <circle cx="50" cy="87" r="4.5" className={className} />
    </>
  );
}

function IconBotella({ className }: IconProps) {
  return (
    <path
      d="M40 3h20v10c7 2 12 8 13 16l3 60c0 5 -4 9 -9 9H33c-5 0 -9 -4 -9 -9l3 -60c1 -8 6 -14 13 -16z"
      className={className}
    />
  );
}

function IconCasco({ className }: IconProps) {
  return (
    <>
      <path
        d="M8 62A42 42 0 0 1 92 62v16a6 6 0 0 1 -6 6H14a6 6 0 0 1 -6 -6z"
        className={className}
      />
      <path d="M20 56h60v8H20z" className={className} />
    </>
  );
}

function IconEstrella({ className }: IconProps) {
  return (
    <path
      d="M50 4 61 37 96 37 68 57 79 91 50 70 21 91 32 57 4 37 39 37z"
      className={className}
    />
  );
}

function IconCorazon({ className }: IconProps) {
  return (
    <path
      d="M50 90C22 68 5 49 5 29 5 13 17 2 32 2c8 0 15 4 18 11 3-7 10-11 18-11 15 0 27 11 27 27 0 20-17 39-45 61z"
      className={className}
    />
  );
}

// Dónde va cada silueta en la hoja (viewBox 0 0 297 200), a qué tamaño
// (fracción de la caja local de 100x100) y con qué tono de luz.
const FORMAS = [
  { Icono: IconPortatil, x: 6, y: 8, s: 0.76, tono: "a" },
  { Icono: IconMovil, x: 94, y: 6, s: 0.5, tono: "b" },
  { Icono: IconEstrella, x: 150, y: 10, s: 0.48, tono: "c" },
  { Icono: IconBotella, x: 206, y: 4, s: 0.82, tono: "b" },
  { Icono: IconCorazon, x: 94, y: 64, s: 0.48, tono: "c" },
  { Icono: IconMovil, x: 150, y: 66, s: 0.46, tono: "a" },
  { Icono: IconCasco, x: 6, y: 92, s: 0.74, tono: "c" },
  { Icono: IconEstrella, x: 206, y: 97, s: 0.76, tono: "a" },
  { Icono: IconCorazon, x: 124, y: 126, s: 0.42, tono: "b" },
] as const;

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
        {FORMAS.map(({ Icono, x, y, s, tono }, i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            {/* Perforado: la misma silueta, agrandada desde su centro. */}
            <g transform="translate(50 50) scale(1.18) translate(-50 -50)">
              <Icono className={styles.perforado} />
            </g>
            <Icono className={`${styles.pieza} ${styles[`tono_${tono}`]}`} />
          </g>
        ))}
      </svg>
      <p className={`dato ${styles.pie}`}>
        {ca ? `Full gran · separació ${SEPARACION_MM} mm` : `Hoja grande · separación ${SEPARACION_MM} mm`}
      </p>
    </div>
  );
}
