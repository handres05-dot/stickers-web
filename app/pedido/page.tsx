import Link from "next/link";
import { idiomaActual } from "@/lib/idioma/servidor";
import { delCatalogo } from "@/lib/idioma/catalogo";
import type { Idioma } from "@/lib/idioma";

const TEXTOS = {
  es: {
    vacioTitulo: "Aún no hay nada aquí",
    vacio:
      "Cuando termines un pliego y lo añadas al pedido, aparecerá en esta página para que lo revises antes de pagar.",
    crear: "Crear mis stickers",
    revisa: "Revisa tu pedido",
    pedido: "Pedido",
    pliegosDelPedido: "Pliegos de tu pedido",
    otroPliego: "Añadir otro pliego",
    totalDelPedido: "Total del pedido",
    total: "Total",
    stickers: "Stickers",
    hojas: "Hojas",
    envio: "Envío",
    envioLuego: "Se calcula en el paso siguiente",
    aPagar: "A pagar por los stickers",
    plazo1: "Lo imprimimos y lo cortamos en",
    dias: (min: number, max: number) =>
      min === max ? `${min} día laborable` : `${min}-${max} días laborables`,
    plazo2: "desde que pagas. Después sale hacia tu dirección.",
    continuar: "Continuar al envío",
    despues: "Después eliges cómo te lo mandamos, y el envío se suma al total.",
    elPliego: (n: number) => `el pliego ${n}`,
    pliego: (n: number) => `Pliego ${n}`,
    sticker: (n: number) => (n === 1 ? "sticker" : "stickers"),
    copiasDelPliego: "copias del pliego",
    hojaDe: (i: number, n: number) => `Hoja ${i} de ${n}`,
    noCabia: (n: number) =>
      `No cabía todo en una hoja, así que tu pliego lleva ${n} hojas en`,
    mismoAcabado: ", el mismo acabado.",
    copia: (n: number) => (n === 1 ? "copia" : "copias"),
    pediste: (n: number) => ` · pediste ${n} y hemos colocado las que caben`,
    pixelada: (actual: number, maximo: number) =>
      `A ${actual} mm esta imagen se verá algo pixelada. Con los píxeles que tiene, se ve nítida hasta ${maximo} mm. Puedes seguir igual, o volver y hacerla más pequeña.`,
    editar: "Editar",
    editarEtiqueta: (e: string) => `Editar ${e}`,
  },
  ca: {
    vacioTitulo: "Encara no hi ha res aquí",
    vacio:
      "Quan acabis un full i l'afegeixis a la comanda, apareixerà en aquesta pàgina perquè el revisis abans de pagar.",
    crear: "Crear els meus adhesius",
    revisa: "Revisa la teva comanda",
    pedido: "Comanda",
    pliegosDelPedido: "Fulls de la teva comanda",
    otroPliego: "Afegir un altre full",
    totalDelPedido: "Total de la comanda",
    total: "Total",
    stickers: "Adhesius",
    hojas: "Fulls",
    envio: "Enviament",
    envioLuego: "Es calcula al pas següent",
    aPagar: "A pagar pels adhesius",
    plazo1: "L'imprimim i el retallem en",
    dias: (min: number, max: number) =>
      min === max ? `${min} dia feiner` : `${min}-${max} dies feiners`,
    plazo2: "des que pagues. Després surt cap a la teva adreça.",
    continuar: "Continuar a l'enviament",
    despues: "Després tries com te l'enviem, i l'enviament se suma al total.",
    elPliego: (n: number) => `el full ${n}`,
    pliego: (n: number) => `Full ${n}`,
    sticker: (n: number) => (n === 1 ? "adhesiu" : "adhesius"),
    copiasDelPliego: "còpies del full",
    hojaDe: (i: number, n: number) => `Full ${i} de ${n}`,
    noCabia: (n: number) =>
      `No hi cabia tot en un full, així que la teva comanda porta ${n} fulls de`,
    mismoAcabado: ", el mateix acabat.",
    copia: (n: number) => (n === 1 ? "còpia" : "còpies"),
    pediste: (n: number) =>
      ` · n'has demanat ${n} i hem col·locat les que hi caben`,
    pixelada: (actual: number, maximo: number) =>
      `A ${actual} mm aquesta imatge es veurà una mica pixelada. Amb els píxels que té, es veu nítida fins a ${maximo} mm. Pots continuar igual, o tornar enrere i fer-la més petita.`,
    editar: "Editar",
    editarEtiqueta: (e: string) => `Editar ${e}`,
  },
};
import styles from "./page.module.css";
import { StepBar } from "@/components/StepBar";
import { SheetPreview } from "@/components/editor/SheetPreview";
import { BotonQuitar } from "@/components/pedido/BotonQuitar";
import { NotaPliego } from "@/components/pedido/NotaPliego";
import { disenoEditorDesde } from "@/components/editor/desdeResumen";
import { urlVistaPrevia } from "@/lib/images/resolution";
import { formatearEuros } from "@/lib/money";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { resumenDePedido, type PliegoResumen } from "@/lib/orders";

export async function generateMetadata() {
  return {
    title:
      (await idiomaActual()) === "ca"
        ? "La teva comanda — Visual"
        : "Tu pedido — Visual",
  };
}

/**
 * Paso 2: el último control antes del dinero (FR-012).
 *
 * Tiene que contestar a cuatro preguntas sin que el cliente tenga que
 * preguntarlas: qué llevo, cuánto cuesta y por qué, cuándo llega, y puedo
 * cambiarlo. Todos los importes vienen recalculados en el servidor
 * (constitución, principio IV): aquí solo se pintan.
 */
export default async function PedidoPage() {
  const sesion = await leerTokenDeSesion();
  const pedido = sesion ? await resumenDePedido(sesion) : null;
  const idioma = await idiomaActual();
  const t = TEXTOS[idioma];

  if (!pedido || pedido.pliegos.length === 0) {
    return (
      <>
        <StepBar pasoActual={2} />
        <div className={`contenedor ${styles.pagina}`}>
          <section className={`tarjeta ${styles.vacio}`}>
            <h1 className={styles.vacioTitulo}>{t.vacioTitulo}</h1>
            <p>{t.vacio}</p>
            <Link href="/editor" className="boton">
              {t.crear}
            </Link>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      <StepBar pasoActual={2} />

      <div className={`contenedor ${styles.pagina}`}>
        <header className={styles.cabecera}>
          <h1>{t.revisa}</h1>
          <p className={styles.codigo}>
            {t.pedido} <span className="dato">{pedido.codigo}</span>
          </p>
        </header>

        <div className={styles.columnas}>
          <section className={styles.pliegos} aria-label={t.pliegosDelPedido}>
            {pedido.pliegos.map((pliego, indice) => (
              <FichaPliego
                key={pliego.id}
                pliego={pliego}
                numero={indice + 1}
                idioma={idioma}
              />
            ))}

            <Link
              href="/editor"
              className={`boton boton--secundario ${styles.otroPliego}`}
            >
              {t.otroPliego}
            </Link>
          </section>

          <aside
            className={`tarjeta ${styles.resumen}`}
            aria-label={t.totalDelPedido}
          >
            <h2 className={styles.resumenTitulo}>{t.total}</h2>

            <dl className={styles.cuentas}>
              <div className={styles.linea}>
                <dt>{t.stickers}</dt>
                <dd className="dato">{pedido.stickersTotales}</dd>
              </div>
              <div className={styles.linea}>
                <dt>{t.hojas}</dt>
                <dd className="dato">{pedido.hojasTotales}</dd>
              </div>
              <div className={`${styles.linea} ${styles.lineaEnvio}`}>
                <dt>{t.envio}</dt>
                <dd>{t.envioLuego}</dd>
              </div>
            </dl>

            <p className={styles.importe}>
              <span className={styles.importeEtiqueta}>{t.aPagar}</span>
              <span className={`dato ${styles.importeNumero}`}>
                {formatearEuros(pedido.totalCents)}
              </span>
            </p>

            {/* FR-019: el plazo se dice antes de pagar, no después. */}
            <p className={styles.plazo}>
              {t.plazo1}{" "}
              <strong>
                {t.dias(pedido.produccion.diasMin, pedido.produccion.diasMax)}
              </strong>{" "}
              {t.plazo2}
            </p>

            <Link href="/envio" className={`boton ${styles.continuar}`}>
              {t.continuar}
            </Link>
            <p className={styles.enObras}>{t.despues}</p>
          </aside>
        </div>
      </div>
    </>
  );
}

function FichaPliego({
  pliego,
  numero,
  idioma,
}: {
  pliego: PliegoResumen;
  numero: number;
  idioma: Idioma;
}) {
  const t = TEXTOS[idioma];
  const { calculo } = pliego;
  const disenosParaHoja = pliego.disenos.map(disenoEditorDesde);
  const etiqueta = t.elPliego(numero);
  const material = delCatalogo(pliego.acabado.nombre, idioma);

  return (
    <article className={`tarjeta ${styles.ficha}`}>
      <header className={styles.fichaCabecera}>
        <div>
          <h2 className={styles.fichaTitulo}>{t.pliego(numero)}</h2>
          <p className={styles.fichaMeta}>
            <span className={styles.acabado}>{material}</span>
            <span className="dato">{calculo.stickersPorJuego}</span>{" "}
            {t.sticker(calculo.stickersPorJuego)}
            {pliego.copiasCompletas > 1 && (
              <>
                {" · "}
                <span className="dato">×{pliego.copiasCompletas}</span>{" "}
                {t.copiasDelPliego}
              </>
            )}
          </p>
        </div>
        <p className={`dato ${styles.fichaImporte}`}>
          {formatearEuros(calculo.precioCents)}
        </p>
      </header>

      <div className={styles.cuerpo}>
        <div className={styles.hojas}>
          {calculo.hojas.map((hoja, i) => (
            <SheetPreview
              key={i}
              disenos={disenosParaHoja}
              colocadas={hoja.colocadas}
              fondoCuadros={false}
              cotas={false}
              compacta
              etiqueta={
                calculo.hojas.length > 1
                  ? t.hojaDe(i + 1, calculo.hojas.length)
                  : undefined
              }
            />
          ))}
        </div>

        <div className={styles.detalle}>
          {/* FR-038: se explica lo que hemos hecho, no lo que no cabía. */}
          {calculo.hojas.length > 1 && (
            <p className={styles.avisoHojas}>
              {t.noCabia(calculo.hojas.length)} <strong>{material}</strong>
              {t.mismoAcabado}
            </p>
          )}

          <ul className={styles.disenos}>
            {pliego.disenos.map((diseno) => (
              <li key={diseno.id} className={styles.diseno}>
                <span className={styles.disenoMiniatura}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={urlVistaPrevia(diseno.publicId, {
                      sinFondo: diseno.sinFondo,
                      sinMargenes: diseno.sinMargenes,
                    })}
                    alt=""
                    className={styles.disenoImagen}
                  />
                </span>

                <span className={styles.disenoDatos}>
                  <span className={`dato ${styles.disenoMedida}`}>
                    {diseno.anchoMm} × {diseno.altoMm} mm
                  </span>
                  <span className={styles.disenoCopias}>
                    <span className="dato">{diseno.colocadas}</span>{" "}
                    {t.copia(diseno.colocadas)}
                    {diseno.colocadas < diseno.copias && (
                      <>{t.pediste(diseno.copias)}</>
                    )}
                  </span>

                  {/* FR-039: decirlo ahora, que después de pagar ya es una
                  reclamación. */}
                  {diseno.aviso && (
                    <span className={styles.avisoResolucion}>
                      {t.pixelada(
                        diseno.aviso.ladoActualMm,
                        diseno.aviso.ladoMaximoMm,
                      )}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>

          {/* FR-044: la aclaración va pegada al pliego del que habla, no al
          final del pedido: así no hay que explicar a cuál se refiere. */}
          <NotaPliego
            pliegoId={pliego.id}
            nota={pliego.nota}
            etiqueta={etiqueta}
          />
        </div>
      </div>

      <footer className={styles.acciones}>
        <Link
          href={`/editor?acabado=${pliego.acabado.id}&pliego=${pliego.id}`}
          className={`herramienta ${styles.editar}`}
          aria-label={t.editarEtiqueta(etiqueta)}
        >
          <IconoLapiz />
          <span>{t.editar}</span>
        </Link>
        <BotonQuitar pliegoId={pliego.id} etiqueta={etiqueta} />
      </footer>
    </article>
  );
}

function IconoLapiz() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      fill="none"
    >
      <path
        d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
