// Compañía para el aviso de "Aplicando el cambio…". Mientras el servidor
// trabaja no hay nada que mirar, y una espera muda se hace larga: aquí un
// sticker se despega de su papel y vuelve a su sitio, en bucle, que es
// justo lo que la tienda vende.
//
// Dibujo plano y de una pieza: trazo de 2px como el resto de los iconos
// (iconos.tsx) y sin librerías, solo CSS. Es decoración, no información:
// va con aria-hidden y el texto de al lado sigue diciéndolo todo. Quien
// tenga el sistema en "menos movimiento" lo ve quieto y pegado.

import styles from "./StickerTrabajando.module.css";

type Props = { className?: string };

export function StickerTrabajando({ className }: Props) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={52}
      height={52}
      fill="none"
      className={`${styles.sticker} ${className ?? ""}`}
      aria-hidden="true"
    >
      {/* El papel de atrás: a rayas, para que se entienda que el sticker
          estaba pegado ahí y se está levantando. */}
      <rect
        x="6"
        y="10"
        width="36"
        height="32"
        rx="9"
        className={styles.papel}
        strokeWidth="2"
        strokeDasharray="4 4"
        strokeLinecap="round"
      />

      {/* La sombra crece cuando la esquina se separa del papel: sin ella
          el giro no se lee como un despegue. */}
      <ellipse cx="30" cy="40.5" rx="8" ry="1.6" className={styles.sombra} />

      {/* Sticker y dibujo giran juntos, agarrados por la esquina de
          arriba a la izquierda. */}
      <g className={styles.pieza}>
        <rect
          x="10"
          y="14"
          width="28"
          height="24"
          rx="7"
          className={styles.recorte}
          strokeWidth="2"
        />
        <path
          d="M24 32c-5.2-3.6-7.4-6-7.4-8.6a4 4 0 0 1 7.4-2.2 4 4 0 0 1 7.4 2.2c0 2.6-2.2 5-7.4 8.6z"
          className={styles.dibujo}
        />
      </g>
    </svg>
  );
}
