import Link from "next/link";
import { idiomaActual } from "@/lib/idioma/servidor";
import { delCatalogo } from "@/lib/idioma/catalogo";

const TEXTOS = {
  es: {
    titulo: "Todo listo",
    pedido: "Pedido",
    queLlevas: "Qué llevas",
    stickers: "stickers",
    cambiarPedido: "Cambiar algo del pedido",
    dondeRecoges: "Dónde lo recoges",
    adondeVa: "A dónde va",
    cambiarRecogida: "Cambiar la recogida",
    cambiarDireccion: "Cambiar la dirección",
    totalAPagar: "Total a pagar",
    aPagar: "A pagar",
    Stickers: "Stickers",
    recogida: "Recogida",
    envio: "Envío",
    imprimimos: "Lo imprimimos en",
    dias: (min: number, max: number) =>
      min === max ? `${min} día laborable` : `${min}-${max} días laborables`,
    desdeQuePagas: "desde que pagas, y después",
    alPunto: "sale hacia el punto",
    aTuDireccion: "sale hacia tu dirección",
  },
  ca: {
    titulo: "Tot a punt",
    pedido: "Comanda",
    queLlevas: "Què hi portes",
    stickers: "adhesius",
    cambiarPedido: "Canviar alguna cosa de la comanda",
    dondeRecoges: "On la reculls",
    adondeVa: "On va",
    cambiarRecogida: "Canviar la recollida",
    cambiarDireccion: "Canviar l'adreça",
    totalAPagar: "Total a pagar",
    aPagar: "A pagar",
    Stickers: "Adhesius",
    recogida: "Recollida",
    envio: "Enviament",
    imprimimos: "L'imprimim en",
    dias: (min: number, max: number) =>
      min === max ? `${min} dia feiner` : `${min}-${max} dies feiners`,
    desdeQuePagas: "des que pagues, i després",
    alPunto: "surt cap al punt",
    aTuDireccion: "surt cap a la teva adreça",
  },
};
import { redirect } from "next/navigation";
import styles from "./page.module.css";
import { StepBar } from "@/components/StepBar";
import { FormularioPago } from "@/components/pago/FormularioPago";
import { formatearEuros } from "@/lib/money";
import { leerTokenDeSesion } from "@/lib/orders/sesion";
import { resumenDePedido } from "@/lib/orders";
import { cobroConfigurado, simulacionForzada } from "@/lib/payments";

export async function generateMetadata() {
  return { title: (await idiomaActual()) === "ca" ? "Pagament — Visual" : "Pago — Visual" };
}

/**
 * Paso 4: el pago (HU-7).
 *
 * La última pantalla antes del dinero enseña, junto, todo lo que el cliente
 * está a punto de comprometer: qué lleva, a dónde va y cuánto se le va a
 * cobrar. Después ya no hay vuelta atrás — y en un producto hecho a medida,
 * literalmente: no tiene derecho de devolución, y eso hay que decirlo aquí,
 * no en la letra pequeña.
 */
export default async function PagoPage() {
  const sesion = await leerTokenDeSesion();
  const pedido = sesion ? await resumenDePedido(sesion) : null;

  if (!pedido || pedido.pliegos.length === 0) redirect("/pedido");
  if (!pedido.envio) redirect("/envio");
  const idioma = await idiomaActual();
  const t = TEXTOS[idioma];

  return (
    <>
      <StepBar pasoActual={4} />

      <div className={`contenedor ${styles.pagina}`}>
        <header className={styles.cabecera}>
          <h1>{t.titulo}</h1>
          <p className={styles.codigo}>
            {t.pedido} <span className="dato">{pedido.codigo}</span>
          </p>
        </header>

        <div className={styles.columnas}>
          <div className={styles.repaso}>
            <section className={`tarjeta ${styles.bloque}`}>
              <h2 className={styles.titulo}>{t.queLlevas}</h2>
              <ul className={styles.pliegos}>
                {pedido.pliegos.map((pliego, indice) => (
                  <li key={pliego.id}>
                    <span className={styles.acabado}>{delCatalogo(pliego.acabado.nombre, idioma)}</span>
                    <span className="dato">{pliego.calculo.stickersPorJuego}</span> {t.stickers}
                    {pliego.copiasCompletas > 1 && (
                      <>
                        {" "}
                        · <span className="dato">×{pliego.copiasCompletas}</span>
                      </>
                    )}
                    <span className={`dato ${styles.importePliego}`}>
                      {formatearEuros(pliego.calculo.precioCents)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className={styles.editar}>
                <Link href="/pedido">{t.cambiarPedido}</Link>
              </p>
            </section>

            <section className={`tarjeta ${styles.bloque}`}>
              <h2 className={styles.titulo}>
                {pedido.envio.puntoNombre ? t.dondeRecoges : t.adondeVa}
              </h2>
              <address className={styles.direccion}>
                {/* Cuando lo recoge él, la dirección de abajo es la del punto:
                    el nombre del sitio va delante o no se entiende de quién
                    es esa calle. */}
                {pedido.envio.puntoNombre ? (
                  <strong>{pedido.envio.puntoNombre}</strong>
                ) : (
                  pedido.envio.nombre
                )}
                <br />
                {pedido.envio.calle}
                {pedido.envio.detalle && `, ${pedido.envio.detalle}`}
                <br />
                <span className="dato">{pedido.envio.codigoPostal}</span> {pedido.envio.ciudad} (
                {pedido.envio.provincia})
              </address>
              <p className={styles.metodo}>
                {delCatalogo(pedido.envio.metodoNombre, idioma)} ·{" "}
                <span className="dato">{formatearEuros(pedido.envio.precioCents)}</span>
              </p>
              <p className={styles.editar}>
                <Link href="/envio">
                  {pedido.envio.puntoNombre ? t.cambiarRecogida : t.cambiarDireccion}
                </Link>
              </p>
            </section>

            <FormularioPago
              importeCents={pedido.totalConEnvioCents}
              // En producción nunca se simula: sin claves, el botón falla en vez de
              // fingir, así que el aviso de «simula el cobro» sería mentira.
              cobroReal={cobroConfigurado() || process.env.NODE_ENV === "production"}
              simuladoAProposito={simulacionForzada()}
            />
          </div>

          <aside className={`tarjeta ${styles.resumen}`} aria-label={t.totalAPagar}>
            <h2 className={styles.resumenTitulo}>{t.aPagar}</h2>

            <dl className={styles.cuentas}>
              <div className={styles.linea}>
                <dt>
                  {t.Stickers} <span className={styles.detalle}>({pedido.stickersTotales})</span>
                </dt>
                <dd className="dato">{formatearEuros(pedido.totalCents)}</dd>
              </div>
              <div className={styles.linea}>
                <dt>{pedido.envio.puntoNombre ? t.recogida : t.envio}</dt>
                <dd className="dato">{formatearEuros(pedido.envio.precioCents)}</dd>
              </div>
            </dl>

            <p className={styles.importe}>
              <span className={`dato ${styles.importeNumero}`}>
                {formatearEuros(pedido.totalConEnvioCents)}
              </span>
            </p>

            <p className={styles.plazo}>
              {t.imprimimos} {t.dias(pedido.produccion.diasMin, pedido.produccion.diasMax)}{" "}
              {t.desdeQuePagas} {pedido.envio.puntoNombre ? t.alPunto : t.aTuDireccion}.
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}
