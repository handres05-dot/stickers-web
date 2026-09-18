import Link from "next/link";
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

export const metadata = { title: "Tu pedido — PliegoStickers" };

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

  if (!pedido || pedido.pliegos.length === 0) {
    return (
      <>
        <StepBar pasoActual={2} />
        <div className={`contenedor ${styles.pagina}`}>
          <section className={`tarjeta ${styles.vacio}`}>
            <h1 className={styles.vacioTitulo}>Aún no hay nada aquí</h1>
            <p>
              Cuando termines un pliego y lo añadas al pedido, aparecerá en esta página
              para que lo revises antes de pagar.
            </p>
            <Link href="/acabados" className="boton">
              Crear mis stickers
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
          <h1>Revisa tu pedido</h1>
          <p className={styles.codigo}>
            Pedido <span className="dato">{pedido.codigo}</span>
          </p>
        </header>

        <div className={styles.columnas}>
          <section className={styles.pliegos} aria-label="Pliegos de tu pedido">
            {pedido.pliegos.map((pliego, indice) => (
              <FichaPliego key={pliego.id} pliego={pliego} numero={indice + 1} />
            ))}

            <Link href="/acabados" className={`boton boton--secundario ${styles.otroPliego}`}>
              Añadir otro pliego
            </Link>
          </section>

          <aside className={`tarjeta ${styles.resumen}`} aria-label="Total del pedido">
            <h2 className={styles.resumenTitulo}>Total</h2>

            <dl className={styles.cuentas}>
              <div className={styles.linea}>
                <dt>Stickers</dt>
                <dd className="dato">{pedido.stickersTotales}</dd>
              </div>
              <div className={styles.linea}>
                <dt>Hojas</dt>
                <dd className="dato">{pedido.hojasTotales}</dd>
              </div>
              <div className={`${styles.linea} ${styles.lineaEnvio}`}>
                <dt>Envío</dt>
                <dd>Se calcula en el paso siguiente</dd>
              </div>
            </dl>

            <p className={styles.importe}>
              <span className={styles.importeEtiqueta}>A pagar por los stickers</span>
              <span className={`dato ${styles.importeNumero}`}>
                {formatearEuros(pedido.totalCents)}
              </span>
            </p>

            {/* FR-019: el plazo se dice antes de pagar, no después. */}
            <p className={styles.plazo}>
              Lo imprimimos y lo cortamos en{" "}
              <strong>
                {pedido.produccion.diasMin === pedido.produccion.diasMax
                  ? `${pedido.produccion.diasMin} día laborable`
                  : `${pedido.produccion.diasMin}-${pedido.produccion.diasMax} días laborables`}
              </strong>{" "}
              desde que pagas. Después sale hacia tu dirección.
            </p>

            <button type="button" className={`boton ${styles.continuar}`} disabled>
              Continuar al envío
            </button>
            <p className={styles.enObras}>
              El envío y el pago todavía se están montando. Tu pliego queda guardado.
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}

function FichaPliego({ pliego, numero }: { pliego: PliegoResumen; numero: number }) {
  const { calculo } = pliego;
  const disenosParaHoja = pliego.disenos.map(disenoEditorDesde);
  const etiqueta = `el pliego ${numero}`;

  return (
    <article className={`tarjeta ${styles.ficha}`}>
      <header className={styles.fichaCabecera}>
        <div>
          <h2 className={styles.fichaTitulo}>Pliego {numero}</h2>
          <p className={styles.fichaMeta}>
            <span className={styles.acabado}>{pliego.acabado.nombre}</span>
            <span className="dato">{calculo.stickersPorJuego}</span>{" "}
            {calculo.stickersPorJuego === 1 ? "sticker" : "stickers"}
            {pliego.copiasCompletas > 1 && (
              <>
                {" · "}
                <span className="dato">×{pliego.copiasCompletas}</span> copias del pliego
              </>
            )}
          </p>
        </div>
        <p className={`dato ${styles.fichaImporte}`}>{formatearEuros(calculo.precioCents)}</p>
      </header>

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
              calculo.hojas.length > 1 ? `Hoja ${i + 1} de ${calculo.hojas.length}` : undefined
            }
          />
        ))}
      </div>

      {/* FR-038: se explica lo que hemos hecho, no lo que no cabía. */}
      {calculo.hojas.length > 1 && (
        <p className={styles.avisoHojas}>
          No cabía todo en una hoja, así que tu pliego lleva{" "}
          <span className="dato">{calculo.hojas.length}</span> hojas en{" "}
          <strong>{pliego.acabado.nombre}</strong>, el mismo acabado.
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
                {diseno.colocadas === 1 ? "copia" : "copias"}
                {diseno.colocadas < diseno.copias && (
                  <> · pediste {diseno.copias} y hemos colocado las que caben</>
                )}
              </span>

              {/* FR-039: decirlo ahora, que después de pagar ya es una
                  reclamación. */}
              {diseno.aviso && (
                <span className={styles.avisoResolucion}>
                  A {diseno.aviso.ladoActualMm} mm esta imagen se verá algo pixelada. Con
                  los píxeles que tiene, se ve nítida hasta{" "}
                  <span className="dato">{diseno.aviso.ladoMaximoMm} mm</span>. Puedes
                  seguir igual, o volver y hacerla más pequeña.
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>

      {/* FR-044: la aclaración va pegada al pliego del que habla, no al
          final del pedido: así no hay que explicar a cuál se refiere. */}
      <NotaPliego pliegoId={pliego.id} nota={pliego.nota} etiqueta={etiqueta} />

      <footer className={styles.acciones}>
        <Link
          href={`/editor?acabado=${pliego.acabado.id}&pliego=${pliego.id}`}
          className={`herramienta ${styles.editar}`}
          aria-label={`Editar ${etiqueta}`}
        >
          <IconoLapiz />
          <span>Editar</span>
        </Link>
        <BotonQuitar pliegoId={pliego.id} etiqueta={etiqueta} />
      </footer>
    </article>
  );
}

function IconoLapiz() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none">
      <path
        d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
