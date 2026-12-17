import Link from "next/link";
import styles from "./OpcionesPortada.module.css";

/**
 * Las dos formas de pedir, en la portada.
 *
 * Es la primera decisión del cliente, así que va pegada al hero y sustituye
 * al botón único: con dos productos, un "Crear mis stickers" genérico no
 * dice a cuál de los dos lleva.
 *
 * Las dos hojas están dibujadas en vector sobre un viewBox en milímetros
 * reales (210 × 297, un A4), así que las proporciones de la hoja y de los
 * stickers son las de verdad. Sin color: el color lo pone el diseño del
 * cliente, nunca la interfaz.
 */

const RADIO = 10;

// Hoja mezclada: tres tamaños distintos, acomodados en filas como lo hace
// el editor (de arriba a la izquierda, lo grande primero).
const MEZCLA: { x: number; y: number; w: number; h: number; r?: number }[] = [
  { x: 14, y: 14, w: 112, h: 112, r: 18 },
  { x: 134, y: 14, w: 62, h: 62, r: 12 },
  { x: 134, y: 86, w: 62, h: 40 },
  { x: 14, y: 136, w: 86, h: 86, r: 43 },
  { x: 110, y: 136, w: 86, h: 86, r: 16 },
  { x: 14, y: 232, w: 41, h: 41 },
  { x: 61, y: 232, w: 41, h: 41 },
  { x: 108, y: 232, w: 41, h: 41 },
  { x: 155, y: 232, w: 41, h: 41 },
];

// Hoja por cantidad: la misma pieza repetida, 4 × 5.
const COLUMNAS = [14, 61, 108, 155];
const FILAS = [24, 76, 128, 180, 232];

function Hoja({ children }: { children: React.ReactNode }) {
  return (
    <svg
      className={styles.hoja}
      viewBox="0 0 210 297"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="0.5"
        y="0.5"
        width="209"
        height="296"
        rx="4"
        fill="var(--papel)"
        stroke="var(--trazo)"
      />
      {children}
    </svg>
  );
}

export function HojaMezcla() {
  return (
    <Hoja>
      {MEZCLA.map((p) => (
        <rect
          key={`${p.x}-${p.y}`}
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.h}
          rx={p.r ?? RADIO}
          className={styles.pieza}
        />
      ))}
    </Hoja>
  );
}

export function HojaCantidad() {
  return (
    <Hoja>
      {FILAS.map((y) =>
        COLUMNAS.map((x) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={41}
            height={41}
            rx={RADIO}
            className={styles.pieza}
          />
        )),
      )}
    </Hoja>
  );
}

export type Opcion = {
  href: string;
  titulo: string;
  texto: string;
  accion: string;
  dibujo: "cantidad" | "mezcla";
};

export function OpcionesPortada({
  titulo,
  opciones,
}: {
  titulo: string;
  opciones: Opcion[];
}) {
  return (
    <section className={`contenedor ${styles.seccion}`}>
      <h2>{titulo}</h2>
      <ul className={styles.lista}>
        {opciones.map((opcion) => (
          <li key={opcion.href}>
            <Link href={opcion.href} className={styles.tarjeta}>
              <span className={styles.marco}>
                {opcion.dibujo === "cantidad" ? <HojaCantidad /> : <HojaMezcla />}
              </span>
              <span className={styles.cuerpo}>
                <span className={styles.nombre}>{opcion.titulo}</span>
                <span className={styles.texto}>{opcion.texto}</span>
                <span className={styles.accion}>{opcion.accion}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
