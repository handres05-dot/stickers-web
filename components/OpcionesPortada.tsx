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

/**
 * Siluetas reconocibles, dibujadas en una caja de 100 × 100 y colocadas
 * luego en la hoja. Son recortes planos, sin cara ni color: lo que se
 * reconoce es la forma del troquel, que es lo que vende la hoja.
 */
const SILUETAS: Record<string, string> = {
  gato: "M18 38 L13 7 L44 25 C48 24 52 24 56 25 L87 7 L82 38 C90 48 94 58 94 68 C94 84 74 96 50 96 C26 96 6 84 6 68 C6 58 10 48 18 38 Z",
  mariposa:
    "M50 24 C44 8 28 2 18 8 C6 15 6 32 20 42 C8 48 4 64 14 76 C24 88 42 84 50 66 C58 84 76 88 86 76 C96 64 92 48 80 42 C94 32 94 15 82 8 C72 2 56 8 50 24 Z",
  corazon:
    "M50 93 C19 72 5 54 5 36 C5 19 17 7 31 7 C40 7 46 11 50 18 C54 11 60 7 69 7 C83 7 95 19 95 36 C95 54 81 72 50 93 Z",
  helado:
    "M50 97 L70 50 H30 Z M18 40 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0 M46 38 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0 M34 24 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0",
  flor:
    "M31 20 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0 M57 35 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0 M57 65 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0 M31 80 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0 M5 65 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0 M5 35 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0 M33 50 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0",
  fantasma:
    "M50 4 C28 4 14 20 14 42 V92 L26 82 L38 92 L50 82 L62 92 L74 82 L86 92 V42 C86 20 72 4 50 4 Z",
  nube: "M26 78 C12 78 2 68 2 56 C2 45 10 36 21 34 C25 19 38 9 53 9 C70 9 84 22 86 38 C94 42 99 50 99 59 C99 70 90 78 79 78 Z",
  luna: "M63 7 A44 44 0 1 0 63 93 A36 36 0 1 1 63 7 Z",
  seta: "M7 48 C7 23 26 5 50 5 C74 5 93 23 93 48 Z M37 48 H63 V82 C63 90 57 95 50 95 C43 95 37 90 37 82 Z",
  estrella:
    "M50 2 L61.5 34.2 L95.7 35.2 L68.5 56 L78.2 88.8 L50 69.5 L21.8 88.8 L31.5 56 L4.3 35.2 L38.5 34.2 Z",
  rayo: "M60 3 L17 57 H44 L39 97 L84 41 H55 L60 3 Z",
  hoja: "M8 92 C8 45 45 8 92 8 C92 55 55 92 8 92 Z",
  cohete:
    "M50 3 C64 17 73 37 73 56 V69 H27 V56 C27 37 36 17 50 3 Z M27 57 L11 79 V93 L27 81 Z M73 57 L89 79 V93 L73 81 Z M39 77 H61 L55 97 H45 Z",
};

// Hoja mezclada: siluetas distintas y de cuatro tamaños, acomodadas en
// filas como lo hace el editor (lo grande primero, arriba a la izquierda).
const MEZCLA: { forma: string; x: number; y: number; lado: number }[] = [
  { forma: "gato", x: 14, y: 14, lado: 96 },
  { forma: "mariposa", x: 118, y: 20, lado: 78 },
  { forma: "corazon", x: 14, y: 118, lado: 62 },
  { forma: "helado", x: 84, y: 118, lado: 62 },
  { forma: "flor", x: 152, y: 126, lado: 44 },
  { forma: "fantasma", x: 14, y: 190, lado: 54 },
  { forma: "nube", x: 76, y: 196, lado: 54 },
  { forma: "luna", x: 138, y: 190, lado: 54 },
  { forma: "estrella", x: 14, y: 252, lado: 31 },
  { forma: "rayo", x: 51, y: 252, lado: 31 },
  { forma: "hoja", x: 88, y: 252, lado: 31 },
  { forma: "cohete", x: 125, y: 252, lado: 31 },
  { forma: "seta", x: 162, y: 252, lado: 31 },
];

// Hoja por cantidad: la misma pieza rectangular repetida. Rectángulo y no
// silueta a propósito: es el pedido del comercio que encarga su logo.
const COLUMNAS = [14, 61, 108, 155];
const FILAS = [20, 66, 112, 158, 204, 250];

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

function Pieza({
  forma,
  x,
  y,
  lado,
}: {
  forma: string;
  x: number;
  y: number;
  lado: number;
}) {
  const escala = lado / 100;
  return (
    <path
      d={SILUETAS[forma]}
      className={styles.pieza}
      transform={`translate(${x} ${y}) scale(${escala})`}
    />
  );
}

export function HojaMezcla() {
  return (
    <Hoja>
      {MEZCLA.map((p, i) => (
        <Pieza key={`${p.forma}-${i}`} forma={p.forma} x={p.x} y={p.y} lado={p.lado} />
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
            height={32}
            rx={6}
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
