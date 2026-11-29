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

/** Varita mágica: la varita con sus chispas. */
export function IconoVarita(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 21l11-11" />
      <path d="M15.5 9.5l-1-1 3-3 1 1-3 3z" />
      <path d="M18 3V1M22 7h2M19.5 4.5l1.5-1.5M19.5 9.5l1.5 1.5" />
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

/** Quitar el margen vacío: flechas apuntando hacia dentro del dibujo. */
export function IconoSinMargenes(props: Props) {
  return (
    <svg {...base} {...props}>
      <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
      <path d="M3 3l3.5 3.5M21 3l-3.5 3.5M3 21l3.5-3.5M21 21l-3.5-3.5" />
      <path d="M3 6.2V3h3.2M20.8 3H18v3.2M3 17.8V21h3.2M18 21h2.8v-3.2" />
    </svg>
  );
}

/** Restar, en un control de pasos. */
export function IconoMenos(props: Props) {
  return (
    <svg {...base} {...props} strokeWidth={2.5}>
      <path d="M5 12h14" />
    </svg>
  );
}

/** Sumar, en un control de pasos. */
export function IconoMas(props: Props) {
  return (
    <svg {...base} {...props} strokeWidth={2.5}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** Borrar a mano: la goma de lápiz, de canto. */
export function IconoGoma(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M14.5 3.5a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L11 19H6.2L3.5 16.3a2 2 0 0 1 0-2.8z" />
      <path d="M11 19h10" />
      <path d="M9 9l6 6" />
    </svg>
  );
}

/** Deshacer el último trazo: la flecha que vuelve sobre sus pasos. */
export function IconoDeshacer(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10h10a5 5 0 0 1 0 10H9" />
      <path d="M4 10l4-4M4 10l4 4" />
    </svg>
  );
}

/** Volver a la imagen de partida: la vuelta entera. */
export function IconoVolverAlOriginal(props: Props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.9-6.4" />
      <path d="M3 4.5v5h5" />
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
