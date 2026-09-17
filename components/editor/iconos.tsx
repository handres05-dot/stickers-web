// Iconos de la barra de herramientas. Trazo de 2px en currentColor, para
// que hereden el color del botón y encajen con el contorno de la identidad.
// Siempre acompañados de su etiqueta de texto: un icono solo, sin palabra,
// obliga al cliente a adivinar.

type Props = { className?: string };

const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Quitar fondo: la varita del recorte automático. */
export function IconoQuitarFondo(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M15 9h0M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5" />
    </svg>
  );
}

/** Borde blanco: una silueta con su contorno alrededor. */
export function IconoBorde(props: Props) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" strokeDasharray="3 3" />
      <rect x="7" y="7" width="10" height="10" rx="2.5" />
    </svg>
  );
}

/** Recortar: las dos escuadras del encuadre. */
export function IconoRecortar(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </svg>
  );
}

/** Retocar a mano: el pincel. */
export function IconoRetocar(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08" />
      <path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z" />
    </svg>
  );
}

/** Fondo a cuadros: el tablero de transparencia. */
export function IconoCuadros(props: Props) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 12h18M12 3v18" />
      <path d="M3 3h9v9H3zM12 12h9v9h-9z" fill="currentColor" stroke="none" opacity="0.25" />
    </svg>
  );
}

/** Cotas: la regla con sus marcas. */
export function IconoCotas(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M3 8h18M3 6v4M21 6v4" />
      <path d="M3 16h18M3 14v4M21 14v4" opacity="0.45" />
    </svg>
  );
}

/** Girar a la izquierda: flecha curva antihoraria. */
export function IconoGirarIzquierda(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M3 5v5h5" />
      <path d="M3.5 10a8.5 8.5 0 1 1 1.6 6.5" />
    </svg>
  );
}

/** Girar a la derecha: flecha curva horaria. */
export function IconoGirarDerecha(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M21 5v5h-5" />
      <path d="M20.5 10a8.5 8.5 0 1 0-1.6 6.5" />
    </svg>
  );
}

/** Quitar el diseño. */
export function IconoPapelera(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />
    </svg>
  );
}
