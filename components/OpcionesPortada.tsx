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
  estrella:
    "M50 2 L61.5 34.2 L95.7 35.2 L68.5 56 L78.2 88.8 L50 69.5 L21.8 88.8 L31.5 56 L4.3 35.2 L38.5 34.2 Z",
  rayo: "M60 3 L17 57 H44 L39 97 L84 41 H55 L60 3 Z",
  corazon:
    "M50 93 C19 72 5 54 5 36 C5 19 17 7 31 7 C40 7 46 11 50 18 C54 11 60 7 69 7 C83 7 95 19 95 36 C95 54 81 72 50 93 Z",
  luna: "M63 7 A44 44 0 1 0 63 93 A36 36 0 1 1 63 7 Z",
  cohete:
    "M50 3 C64 17 73 37 73 56 V69 H27 V56 C27 37 36 17 50 3 Z M27 57 L11 79 V93 L27 81 Z M73 57 L89 79 V93 L73 81 Z M39 77 H61 L55 97 H45 Z",
  hoja: "M8 92 C8 45 45 8 92 8 C92 55 55 92 8 92 Z",
  montana: "M3 89 L34 33 L54 65 L67 47 L97 89 Z",
};

// Hoja mezclada: siluetas distintas y de tres tamaños, acomodadas en filas
// como lo hace el editor (lo grande primero, arriba a la izquierda).
const MEZCLA: { forma: keyof typeof SILUETAS | string; x: number; y: number; lado: number }[] = [
  { forma: "gato", x: 14, y: 14, lado: 112 },
  { forma: "estrella", x: 136, y: 14, lado: 60 },
  { forma: "rayo", x: 136, y: 84, lado: 60 },
  { forma: "corazon", x: 14, y: 138, lado: 86 },
  { forma: "luna", x: 110, y: 138, lado: 86 },
  { forma: "cohete", x: 14, y: 236, lado: 41 },
  { forma: "hoja", x: 61, y: 236, lado: 41 },
  { forma: "montana", x: 108, y: 236, lado: 41 },
  { forma: "estrella", x: 155, y: 236, lado: 41 },
];

// Hoja por cantidad: la misma silueta repetida, 4 × 5.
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
      // El trazo se dibuja antes de escalar, así que se compensa para que
      // todas las siluetas lleven el mismo hilo, midan lo que midan.
      strokeWidth={0.8 / escala}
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
          <Pieza key={`${x}-${y}`} forma="estrella" x={x} y={y} lado={41} />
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
