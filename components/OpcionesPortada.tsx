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
 * La tarjeta se lee de arriba abajo en este orden: en qué se diferencian
 * (la etiqueta), cómo se llama, qué es, el dato que ayuda a decidir y la
 * acción. La etiqueta va primero porque quien llega por primera vez no
 * está eligiendo entre dos nombres, sino entre repetir un diseño o mezclar
 * varios; el nombre solo sirve cuando ya sabe cuál quiere.
 *
 * El enlace de texto azul de antes ("Elegir tamaño y cantidad →") era la
 * única mancha de color del bloque y repetía lo que la tarjeta entera ya
 * hacía, pero sin parecer pulsable. Ahora es un botón de verdad, blanco con
 * el trazo gris, que se enciende con la luz de la marca al pasar por la
 * tarjeta: el color solo aparece en lo que se va a pulsar.
 *
 * La hoja a medida es un dibujo de Julio (17 dic 2026), recortado al papel:
 * el fondo gris y la sombra del montaje se quitaron porque el papel, el hilo
 * del borde y la sombra los pone el CSS, como en el editor.
 *
 * La hoja por cantidad está dibujada aquí: una marca abstracta (arco y punto
 * en el degradado de la marca) repetida 5 × 7 en pieza cuadrada, que es como
 * se ve el encargo de un comercio. El original en vector queda en
 * `disenos/hoja-por-cantidad.svg`, para poder rehacerla.
 */

const DIBUJOS = {
  cantidad: { src: "/imagenes/hoja-por-cantidad-color.webp", ancho: 760, alto: 1075 },
  mezcla: { src: "/imagenes/hoja-a-medida-color.webp", ancho: 760, alto: 1056 },
} as const;

export type Opcion = {
  href: string;
  etiqueta: string;
  titulo: string;
  texto: string;
  dato: string;
  accion: string;
  dibujo: keyof typeof DIBUJOS;
};

export function OpcionesPortada({
  titulo,
  entradilla,
  opciones,
}: {
  titulo: string;
  entradilla: string;
  opciones: Opcion[];
}) {
  return (
    <section className={`contenedor ${styles.seccion}`}>
      <div className={styles.encabezado}>
        <h2>{titulo}</h2>
        <p className={styles.entradilla}>{entradilla}</p>
      </div>
      <ul className={styles.lista}>
        {opciones.map((opcion) => (
          <li key={opcion.href}>
            <Link href={opcion.href} className={`tarjeta ${styles.tarjeta}`}>
              <span className={styles.hoja}>
                <Image
                  src={DIBUJOS[opcion.dibujo].src}
                  alt=""
                  width={DIBUJOS[opcion.dibujo].ancho}
                  height={DIBUJOS[opcion.dibujo].alto}
                  className={styles.dibujo}
                  sizes="(min-width: 768px) 170px, 110px"
                />
              </span>
              <span className={styles.cuerpo}>
                <span className={styles.etiqueta}>{opcion.etiqueta}</span>
                <span className={styles.nombre}>{opcion.titulo}</span>
                <span className={styles.texto}>{opcion.texto}</span>
                <span className={styles.dato}>{opcion.dato}</span>
              </span>
              <span className={styles.accion}>{opcion.accion}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
