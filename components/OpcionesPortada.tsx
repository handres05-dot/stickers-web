import Image from "next/image";
import Link from "next/link";
import styles from "./OpcionesPortada.module.css";

/**
 * Las dos formas de pedir, en la portada.
 *
 * Es la primera decisión del cliente, así que va pegada al hero y sustituye
 * al botón único: con dos productos, un "Crear mis stickers" genérico no
 * dice a cuál de los dos lleva.
 *
 * Las dos hojas son dibujos de Julio (17 dic 2026), recortados al campo de
 * stickers: el titular y el pie que traían se quitaron porque la tarjeta ya
 * los dice, en los dos idiomas, y a este tamaño solo serían manchas. El
 * papel blanco, el hilo del borde y la sombra los pone el CSS, así que la
 * hoja se ve igual que el resto de la tienda.
 */

const DIBUJOS = {
  cantidad: "/imagenes/hoja-por-cantidad.webp",
  mezcla: "/imagenes/hoja-a-medida.webp",
} as const;

export type Opcion = {
  href: string;
  titulo: string;
  texto: string;
  accion: string;
  dibujo: keyof typeof DIBUJOS;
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
                <span className={styles.hoja}>
                  <Image
                    src={DIBUJOS[opcion.dibujo]}
                    alt=""
                    width={760}
                    height={970}
                    className={styles.dibujo}
                    sizes="160px"
                  />
                </span>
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
