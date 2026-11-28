import { ACTUALIZADO, AvisoDeDatos, Dato } from "@/components/legal/Dato";
import { IndiceLegal } from "@/components/legal/IndiceLegal";
import styles from "@/components/legal/Legal.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";
import { datosDeEmpresa, PROVEEDORES } from "@/lib/legal/empresa";

export async function generateMetadata() {
  return {
    title: (await idiomaActual()) === "ca" ? "Privacitat i galetes — Visual" : "Privacidad y cookies — Visual",
  };
}

/**
 * Política de privacidad (RGPD art. 13) y de cookies (LSSI-CE art. 22).
 *
 * Las cookies de la tienda son todas técnicas (pedido, idioma, panel y las
 * de Stripe al pagar), así que no hace falta pedir permiso con un banner.
 * Si un día se añade analítica o publicidad, eso cambia: hará falta banner.
 */
export default async function Privacidad() {
  const idioma = await idiomaActual();
  const datos = datosDeEmpresa();
  const d = (campo: Parameters<typeof Dato>[0]["campo"]) => <Dato datos={datos} campo={campo} idioma={idioma} />;
  const proveedores = (
    <ul>
      {PROVEEDORES[idioma].map(([nombre, que]) => (
        <li key={nombre}>
          <strong>{nombre}</strong>: {que}.
        </li>
      ))}
    </ul>
  );

  if (idioma === "ca") {
    return (
      <>
        <IndiceLegal idioma="ca" />
        <h1>Privacitat i galetes</h1>
        <p className={styles.fecha}>Última actualització: {ACTUALIZADO.ca}</p>
        <AvisoDeDatos datos={datos} idioma="ca" />

        <h2>Qui és el responsable</h2>
        <p>
          {d("titular")}, amb NIF {d("nif")} i domicili a {d("domicilio")}. Per a qualsevol cosa sobre les teves
          dades, escriu a {d("email")}.
        </p>

        <h2>Quines dades recollim i per a què</h2>
        <ul>
          <li>
            <strong>Les imatges que puges</strong>, per preparar i imprimir els teus adhesius.
          </li>
          <li>
            <strong>Nom, correu, telèfon i adreça</strong>, per enviar-te la comanda i avisar-te de com va. El
            telèfon també ens serveix per escriure&apos;t per WhatsApp si tenim un dubte sobre el teu disseny.
          </li>
          <li>
            <strong>El que has demanat i el que has pagat</strong>, perquè ho exigeix la llei comptable i fiscal.
          </li>
          <li>
            <strong>Cap dada de la teva targeta.</strong> El pagament el fa Stripe i nosaltres no veiem el número.
          </li>
        </ul>
        <p>
          Ho fem perquè ho necessitem per complir la teva comanda (article 6.1.b del RGPD) i per complir les
          nostres obligacions legals (article 6.1.c). No t&apos;enviem publicitat, no venem les teves dades a ningú
          i no les fem servir per fer-te perfils.
        </p>

        <h2>Quant de temps les guardem</h2>
        <ul>
          <li>Les dades de la comanda i de la factura, sis anys, que és el que demana el Codi de comerç.</li>
          <li>
            Les imatges, mentre les necessitem per fer la comanda i, si cal, tornar-la a fer. Pots demanar-nos que
            les esborrem quan vulguis.
          </li>
        </ul>

        <h2>Qui més les veu</h2>
        <p>Fem servir aquests proveïdors, que tracten les dades només per nosaltres i amb contracte:</p>
        {proveedores}
        <p>
          Alguns d&apos;aquests proveïdors són dels Estats Units. Quan les dades hi viatgen, ho fan amb les
          garanties que demana el RGPD: el Marc de privacitat de dades UE-EUA o clàusules contractuals tipus.
        </p>

        <h2>Els teus drets</h2>
        <p>
          Pots demanar-nos veure les teves dades, corregir-les, esborrar-les, limitar-ne l&apos;ús, oposar-t&apos;hi
          o endur-te-les. Escriu a {d("email")}. Si creus que no les tractem bé, pots reclamar a l&apos;Agència
          Espanyola de Protecció de Dades (aepd.es).
        </p>

        <h2 id="cookies">Galetes</h2>
        <p>Només fem servir galetes tècniques, les que el web necessita per funcionar. Per això no et demanem permís:</p>
        <ul>
          <li>
            <strong>pedido_sesion</strong>: recorda la teva comanda mentre la prepares. Dura 30 dies.
          </li>
          <li>
            <strong>idioma</strong>: recorda si vols el web en català o en castellà. Dura un any.
          </li>
          <li>
            <strong>Stripe</strong>: quan pagues, Stripe posa les seves galetes per evitar fraus amb la targeta.
          </li>
        </ul>
        <p>No fem servir galetes d&apos;analítica ni de publicitat.</p>
      </>
    );
  }

  return (
    <>
      <IndiceLegal idioma="es" />
      <h1>Privacidad y cookies</h1>
      <p className={styles.fecha}>Última actualización: {ACTUALIZADO.es}</p>
      <AvisoDeDatos datos={datos} idioma="es" />

      <h2>Quién es el responsable</h2>
      <p>
        {d("titular")}, con NIF {d("nif")} y domicilio en {d("domicilio")}. Para cualquier cosa sobre tus datos,
        escribe a {d("email")}.
      </p>

      <h2>Qué datos recogemos y para qué</h2>
      <ul>
        <li>
          <strong>Las imágenes que subes</strong>, para preparar e imprimir tus stickers.
        </li>
        <li>
          <strong>Nombre, correo, teléfono y dirección</strong>, para enviarte el pedido y avisarte de cómo va. El
          teléfono también nos sirve para escribirte por WhatsApp si tenemos una duda sobre tu diseño.
        </li>
        <li>
          <strong>Lo que has pedido y lo que has pagado</strong>, porque lo exige la ley contable y fiscal.
        </li>
        <li>
          <strong>Ningún dato de tu tarjeta.</strong> El pago lo hace Stripe y nosotros no vemos el número.
        </li>
      </ul>
      <p>
        Lo hacemos porque lo necesitamos para cumplir tu pedido (artículo 6.1.b del RGPD) y para cumplir nuestras
        obligaciones legales (artículo 6.1.c). No te mandamos publicidad, no vendemos tus datos a nadie y no los
        usamos para hacerte perfiles.
      </p>

      <h2>Cuánto tiempo los guardamos</h2>
      <ul>
        <li>Los datos del pedido y de la factura, seis años, que es lo que pide el Código de Comercio.</li>
        <li>
          Las imágenes, mientras las necesitemos para hacer el pedido y, si hace falta, rehacerlo. Puedes pedirnos
          que las borremos cuando quieras.
        </li>
      </ul>

      <h2>Quién más los ve</h2>
      <p>Usamos estos proveedores, que tratan los datos solo por cuenta nuestra y con contrato:</p>
      {proveedores}
      <p>
        Algunos de estos proveedores son de Estados Unidos. Cuando los datos viajan allí, lo hacen con las
        garantías que pide el RGPD: el Marco de Privacidad de Datos UE-EE. UU. o cláusulas contractuales tipo.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Puedes pedirnos ver tus datos, corregirlos, borrarlos, limitar su uso, oponerte o llevártelos. Escribe a{" "}
        {d("email")}. Si crees que no los tratamos bien, puedes reclamar ante la Agencia Española de Protección de
        Datos (aepd.es).
      </p>

      <h2 id="cookies">Cookies</h2>
      <p>Solo usamos cookies técnicas, las que la web necesita para funcionar. Por eso no te pedimos permiso:</p>
      <ul>
        <li>
          <strong>pedido_sesion</strong>: recuerda tu pedido mientras lo preparas. Dura 30 días.
        </li>
        <li>
          <strong>idioma</strong>: recuerda si quieres la web en castellano o en catalán. Dura un año.
        </li>
        <li>
          <strong>Stripe</strong>: cuando pagas, Stripe pone sus cookies para evitar fraudes con la tarjeta.
        </li>
      </ul>
      <p>No usamos cookies de analítica ni de publicidad.</p>
    </>
  );
}
