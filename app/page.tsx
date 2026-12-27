import Link from "next/link";
import styles from "./page.module.css";
import { acabadosActivos } from "@/lib/catalog";
import { ajustesDeCantidad } from "@/lib/cantidad/ajustes";
import { formatearEuros } from "@/lib/money";
import { HeroVideo } from "@/components/HeroVideo";
import { OpcionesPortada } from "@/components/OpcionesPortada";
import { IntroLogo } from "@/components/IntroLogo";
import { idiomaActual } from "@/lib/idioma/servidor";
import { nombreDeMaterial } from "@/lib/idioma/catalogo";

const TEXTOS = {
  es: {
    titulo1: "Tus dibujos,",
    titulo2: "hechos stickers.",
    entradilla:
      "Sube tus imágenes, quítales el fondo de un toque y llena una hoja entera. Para el portátil, el móvil, la botella o lo que se te ocurra.",
    opciones: "¿Cómo quieres tu hoja?",
    opcionesEntradilla:
      "Las dos salen en una hoja del acabado que elijas. Lo que cambia es lo que va dentro.",
    cantidad: [
      "Un diseño repetido",
      "Stickers por cantidad",
      "Eliges el tamaño y cuántos quieres; nosotros llenamos la hoja.",
      "Elegir tamaño y cantidad",
    ],
    mezcla: [
      "Varios diseños",
      "Una hoja a tu medida",
      "Montas tu propia hoja con las imágenes que subas, cada una a su tamaño.",
      "Montar mi hoja",
    ],
    tamanosCantidad: (lista: string) => `Tamaños de ${lista}`,
    tamanoLibre: "De 3 cm a la hoja entera",
    unirTamanos: " y ",
    pasos: "Tres pasos y ya",
    paso1: ["Sube lo que quieras", "Una foto, un dibujo, varios distintos. Todos caben en la misma hoja."],
    paso2: ["Quita el fondo", "Un toque y tu dibujo queda recortado, listo para pegar."],
    paso3: ["Llenamos el pliego", "Eliges tamaño y cuántos quieres; nosotros aprovechamos la hoja entera."],
    acabados: "Elige tu acabado",
    nuevo: "Nuevo",
    hoja: "hoja",
    elegir: "Elegir este acabado →",
  },
  ca: {
    titulo1: "Els teus dibuixos,",
    titulo2: "fets adhesius.",
    entradilla:
      "Puja les teves imatges, treu-los el fons d'un toc i omple un full sencer. Per al portàtil, el mòbil, l'ampolla o el que se t'acudeixi.",
    opciones: "Com vols el teu full?",
    opcionesEntradilla:
      "Tots dos surten en un full de l'acabat que triïs. El que canvia és el que hi va dins.",
    cantidad: [
      "Un disseny repetit",
      "Adhesius per quantitat",
      "Tries la mida i quants en vols; nosaltres omplim el full.",
      "Triar mida i quantitat",
    ],
    mezcla: [
      "Diversos dissenys",
      "Un full a la teva mida",
      "Muntes el teu full amb les imatges que pugis, cadascuna a la seva mida.",
      "Muntar el meu full",
    ],
    tamanosCantidad: (lista: string) => `Mides de ${lista}`,
    tamanoLibre: "De 3 cm al full sencer",
    unirTamanos: " i ",
    pasos: "Tres passos i llestos",
    paso1: ["Puja el que vulguis", "Una foto, un dibuix, uns quants de diferents. Tots caben al mateix full."],
    paso2: ["Treu el fons", "Un toc i el teu dibuix queda retallat, a punt per enganxar."],
    paso3: ["Omplim el full", "Tries la mida i quants en vols; nosaltres aprofitem el full sencer."],
    acabados: "Tria el teu acabat",
    nuevo: "Nou",
    hoja: "full",
    elegir: "Triar aquest acabat →",
  },
};

/**
 * Los precios salen del panel, así que esta página no se puede hornear.
 *
 * Sin esto, Next la genera una sola vez al construir y deja los importes
 * pegados al HTML: cambiar un precio en el panel no cambiaría lo que ve el
 * cliente hasta el siguiente despliegue. En desarrollo no se nota, porque
 * ahí nada se hornea; solo aparece una vez publicada.
 */
export const dynamic = "force-dynamic";

// Qué swatch y qué insignia lleva cada acabado. Por nombre porque el
// catálogo vive en el panel (lib/catalog), no hay un id fijo para esto.
// La muestra la elige el dueño en el panel para cada material.
const MUESTRAS_CONOCIDAS = ["brillante", "mate", "holograma", "transparente", "papel"];

/**
 * "3, 5, 7 y 10 cm". Los tamaños salen del panel, así que la portada no
 * puede llevarlos escritos a mano: si Julio quita uno, la tarjeta mentiría.
 */
function listaDeTamanos(mm: number[], union: string) {
  const cm = mm.map((x) => `${x / 10}`);
  if (cm.length === 0) return "";
  if (cm.length === 1) return `${cm[0]} cm`;
  return `${cm.slice(0, -1).join(", ")}${union}${cm[cm.length - 1]} cm`;
}

function estiloAcabado(muestra: string) {
  const tipo = MUESTRAS_CONOCIDAS.includes(muestra) ? muestra : "otro";
  return { tipo, nuevo: tipo === "holograma" };
}

// Compra por impulso desde el móvil: la llamada a la acción aparece antes
// de hacer scroll y se repite al final. Nada de página larga de marketing.
export default async function Home() {
  const acabados = await acabadosActivos();
  const { tamanosMm } = await ajustesDeCantidad();
  const idioma = await idiomaActual();
  const t = TEXTOS[idioma];

  return (
    <>
      <section className={styles.heroBanda}>
        <IntroLogo />
        <div className={`contenedor ${styles.hero}`}>
          <div className={styles.heroTexto}>
            <h1>
              {t.titulo1}
              <br />
              <span className={styles.resaltado} data-texto={t.titulo2}>
                {t.titulo2}
              </span>
            </h1>
            <p className={styles.entradilla}>{t.entradilla}</p>
          </div>

          <HeroVideo />
        </div>
      </section>

      <OpcionesPortada
        titulo={t.opciones}
        entradilla={t.opcionesEntradilla}
        opciones={[
          {
            href: "/cantidad",
            dibujo: "cantidad" as const,
            etiqueta: t.cantidad[0],
            titulo: t.cantidad[1],
            texto: t.cantidad[2],
            dato: t.tamanosCantidad(listaDeTamanos(tamanosMm, t.unirTamanos)),
            accion: t.cantidad[3],
          },
          {
            href: "/editor",
            dibujo: "mezcla" as const,
            etiqueta: t.mezcla[0],
            titulo: t.mezcla[1],
            texto: t.mezcla[2],
            dato: t.tamanoLibre,
            accion: t.mezcla[3],
          },
        ]}
      />

      <section className={`contenedor ${styles.pasos}`}>
        <h2>{t.pasos}</h2>
        <ol className={styles.listaPasos}>
          <li className="tarjeta">
            <span className={`dato ${styles.numero}`}>1</span>
            <h3>{t.paso1[0]}</h3>
            <p>{t.paso1[1]}</p>
          </li>
          <li className="tarjeta">
            <span className={`dato ${styles.numero}`}>2</span>
            <h3>{t.paso2[0]}</h3>
            <p>{t.paso2[1]}</p>
          </li>
          <li className="tarjeta">
            <span className={`dato ${styles.numero}`}>3</span>
            <h3>{t.paso3[0]}</h3>
            <p>{t.paso3[1]}</p>
          </li>
        </ol>
      </section>

      <section className={`${styles.heroBanda} ${styles.acabadosBanda}`}>
        <div className={`contenedor ${styles.acabados}`}>
          <h2 className={styles.acabadosTitulo}>{t.acabados}</h2>
          <ul className={styles.listaAcabados}>
            {acabados.map((acabado) => {
              const { tipo, nuevo } = estiloAcabado(acabado.muestra);
              return (
                <li key={acabado.id}>
                  <Link
                    href={`/editor?acabado=${acabado.id}`}
                    className={styles.acabadoCard}
                  >
                    {nuevo && (
                      <span className={styles.acabadoBadge}>{t.nuevo}</span>
                    )}
                    <span
                      className={`${styles.acabadoSwatch} ${styles[`swatch_${tipo}`]}`}
                      aria-hidden="true"
                    />
                    <span className={styles.acabadoNombre}>{nombreDeMaterial(acabado.nombre, idioma)}</span>
                    <span className={`dato ${styles.acabadoPrecio}`}>
                      {formatearEuros(acabado.precioHojaCents)}
                      <small> / {t.hoja}</small>
                    </span>
                    <span className={styles.acabadoBoton}>
                      {t.elegir}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
