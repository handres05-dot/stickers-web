import Link from "next/link";
import { idiomaActual } from "@/lib/idioma/servidor";
import { delCatalogo } from "@/lib/idioma/catalogo";

const TEXTOS = {
  es: {
    titulo: "¿Dónde te lo mandamos?",
    pedido: "Pedido",
    totalDelPedido: "Total del pedido",
    tuPedido: "Tu pedido",
    stickers: "Stickers",
    recogida: "Recogida",
    envio: "Envío",
    porElegir: "Por elegir",
    total: "Total",
    loRecoges: "Lo recoges en",
    en: ", en",
    hojas: (n: number) => (n === 1 ? "hoja" : "hojas"),
    dias: (min: number, max: number) => (min === max ? `${min} día` : `${min}-${max} días`),
    produccion: "de producción, y después el transporte.",
    irAlPago: "Ir al pago",
    guardaAntes: "Guarda antes la dirección y la forma de envío.",
    volver: "← Volver a revisar el pedido",
  },
  ca: {
    titulo: "On te l'enviem?",
    pedido: "Comanda",
    totalDelPedido: "Total de la comanda",
    tuPedido: "La teva comanda",
    stickers: "Adhesius",
    recogida: "Recollida",
    envio: "Enviament",
    porElegir: "Per triar",
    total: "Total",
    loRecoges: "El reculls a",
    en: ", a",
    hojas: (n: number) => (n === 1 ? "full" : "fulls"),
    dias: (min: number, max: number) => (min === max ? `${min} dia` : `${min}-${max} dies`),
    produccion: "de producció, i després el transport.",
    irAlPago: "Anar al pagament",
    guardaAntes: "Desa abans l'adreça i la forma d'enviament.",
    volver: "← Tornar a revisar la comanda",
  },
};
import { redirect } from "next/navigation";
import styles from "./page.module.css";
import { StepBar } from "@/components/StepBar";
import { FormularioEnvio } from "@/components/envio/FormularioEnvio";
import { formatearEuros } from "@/lib/money";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { resumenDePedido } from "@/lib/orders";
import { opcionesDeEnvio } from "@/lib/shipping";
import { modoDePruebas } from "@/lib/payments";
import { AtajoDePruebas } from "@/components/envio/AtajoDePruebas";

export async function generateMetadata() {
  return { title: (await idiomaActual()) === "ca" ? "Enviament — PliegoStickers" : "Envío — PliegoStickers" };
}

/**
 * Paso 3: a dónde va el pedido (HU-6, FR-016, FR-018).
 *
 * Al lado del formulario, el total sigue a la vista y va sumando el envío
 * en cuanto se elige: el precio del transporte es la sorpresa clásica de
 * una compra por internet, y aquí no debería serlo.
 */
export default async function EnvioPage() {
  const sesion = await leerTokenDeSesion();
  const pedido = sesion ? await resumenDePedido(sesion) : null;

  // Sin pliegos no hay nada que enviar; se vuelve al paso anterior en vez
  // de enseñar un formulario que no lleva a ninguna parte.
  if (!pedido || pedido.pliegos.length === 0) redirect("/pedido");
  const idioma = await idiomaActual();
  const t = TEXTOS[idioma];

  const { tarifas, puntos } = await opcionesDeEnvio({
    hojas: pedido.hojasTotales,
    areaStickersMm2: pedido.areaStickersMm2,
  });

  return (
    <>
      <StepBar pasoActual={3} />

      <div className={`contenedor ${styles.pagina}`}>
        <header className={styles.cabecera}>
          <h1>{t.titulo}</h1>
          <p className={styles.codigo}>
            {t.pedido} <span className="dato">{pedido.codigo}</span>
          </p>
        </header>

        <div className={styles.columnas}>
          <FormularioEnvio opciones={tarifas} puntos={puntos} envio={pedido.envio} />

          <aside className={`tarjeta ${styles.resumen}`} aria-label={t.totalDelPedido}>
            <h2 className={styles.resumenTitulo}>{t.tuPedido}</h2>

            <dl className={styles.cuentas}>
              <div className={styles.linea}>
                <dt>
                  {t.stickers} <span className={styles.detalle}>({pedido.stickersTotales})</span>
                </dt>
                <dd className="dato">{formatearEuros(pedido.totalCents)}</dd>
              </div>
              <div className={styles.linea}>
                <dt>
                  {pedido.envio?.puntoNombre ? t.recogida : t.envio}
                  {pedido.envio && (
                    <span className={styles.detalle}> ({delCatalogo(pedido.envio.metodoNombre, idioma)})</span>
                  )}
                </dt>
                <dd className="dato">
                  {pedido.envio ? formatearEuros(pedido.envio.precioCents) : t.porElegir}
                </dd>
              </div>
            </dl>

            <p className={styles.importe}>
              <span className={styles.importeEtiqueta}>{t.total}</span>
              <span className={`dato ${styles.importeNumero}`}>
                {formatearEuros(pedido.totalConEnvioCents)}
              </span>
            </p>

            {/* Adónde va, en una línea. Si lo recoge él, el sitio es el dato
                que necesita ver confirmado antes de pagar. */}
            {pedido.envio?.puntoNombre && (
              <p className={styles.plazo}>
                {t.loRecoges} <strong>{pedido.envio.puntoNombre}</strong>
                {t.en}{" "}
                {pedido.envio.calle} ({pedido.envio.codigoPostal} {pedido.envio.ciudad}).
              </p>
            )}

            <p className={styles.plazo}>
              <span className="dato">{pedido.hojasTotales}</span>{" "}
              {t.hojas(pedido.hojasTotales)} ·{" "}
              {t.dias(pedido.produccion.diasMin, pedido.produccion.diasMax)} {t.produccion}
            </p>

            {pedido.envio ? (
              <Link href="/pago" className={`boton ${styles.pagar}`}>
                {t.irAlPago}
              </Link>
            ) : (
              <>
                <button type="button" className={`boton ${styles.pagar}`} disabled>
                  {t.irAlPago}
                </button>
                <p className={styles.enObras}>
                  {t.guardaAntes}
                </p>
              </>
            )}

            {/* Solo mientras no haya cobro configurado. */}
            {modoDePruebas() && pedido.envio && <AtajoDePruebas />}

            <Link href="/pedido" className={styles.volver}>
              {t.volver}
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
}
