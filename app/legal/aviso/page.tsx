import { ACTUALIZADO, AvisoDeDatos, Dato } from "@/components/legal/Dato";
import { IndiceLegal } from "@/components/legal/IndiceLegal";
import styles from "@/components/legal/Legal.module.css";
import { idiomaActual } from "@/lib/idioma/servidor";
import { datosDeEmpresa } from "@/lib/legal/empresa";

export async function generateMetadata() {
  return { title: (await idiomaActual()) === "ca" ? "Avís legal — Visual" : "Aviso legal — Visual" };
}

/** Aviso legal (LSSI-CE art. 10): quién está detrás de la web. */
export default async function AvisoLegal() {
  const idioma = await idiomaActual();
  const datos = datosDeEmpresa();
  const d = (campo: Parameters<typeof Dato>[0]["campo"]) => <Dato datos={datos} campo={campo} idioma={idioma} />;

  if (idioma === "ca") {
    return (
      <>
        <IndiceLegal idioma="ca" />
        <h1>Avís legal</h1>
        <p className={styles.fecha}>Última actualització: {ACTUALIZADO.ca}</p>
        <AvisoDeDatos datos={datos} idioma="ca" />

        <h2>Qui som</h2>
        <p>
          Aquest web és de {d("titular")}, amb NIF {d("nif")} i domicili a {d("domicilio")}. Ens pots
          escriure a {d("email")}.
        </p>
        <p>Visual imprimeix i retalla adhesius personalitzats amb els dissenys que puja cada client, i els envia per correu.</p>

        <h2>Les teves imatges són teves</h2>
        <p>
          Les imatges que puges continuen sent teves. Només les fem servir per preparar, imprimir i enviar la teva
          comanda, i no les ensenyem enlloc sense el teu permís.
        </p>
        <p>
          En pujar-les ens assegures que tens dret a imprimir-les: que les has fet tu o que tens permís de qui les
          ha fet. Revisem cada comanda abans d&apos;imprimir-la. Si una imatge vulnera drets d&apos;altres
          persones o és il·legal, no la imprimim i et tornem el que hagis pagat per aquella comanda.
        </p>

        <h2>La resta del web</h2>
        <p>
          Els textos, el disseny i el codi d&apos;aquest web són nostres. No els pots copiar per fer-ne un ús
          comercial sense permís.
        </p>

        <h2>Llei aplicable</h2>
        <p>
          Aquest web es regeix per la llei espanyola. Si ets consumidor, en cas de conflicte pots acudir als
          tribunals del teu domicili.
        </p>
      </>
    );
  }

  return (
    <>
      <IndiceLegal idioma="es" />
      <h1>Aviso legal</h1>
      <p className={styles.fecha}>Última actualización: {ACTUALIZADO.es}</p>
      <AvisoDeDatos datos={datos} idioma="es" />

      <h2>Quiénes somos</h2>
      <p>
        Esta web es de {d("titular")}, con NIF {d("nif")} y domicilio en {d("domicilio")}. Puedes escribirnos a{" "}
        {d("email")}.
      </p>
      <p>Visual imprime y corta stickers personalizados con los diseños que sube cada cliente, y los envía por correo.</p>

      <h2>Tus imágenes son tuyas</h2>
      <p>
        Las imágenes que subes siguen siendo tuyas. Solo las usamos para preparar, imprimir y enviar tu pedido, y no
        las enseñamos en ningún sitio sin tu permiso.
      </p>
      <p>
        Al subirlas nos aseguras que tienes derecho a imprimirlas: que las has hecho tú o que tienes permiso de
        quien las hizo. Revisamos cada pedido antes de imprimirlo. Si una imagen vulnera derechos de otras personas
        o es ilegal, no la imprimimos y te devolvemos lo que hayas pagado por ese pedido.
      </p>

      <h2>El resto de la web</h2>
      <p>
        Los textos, el diseño y el código de esta web son nuestros. No puedes copiarlos para usarlos con fines
        comerciales sin permiso.
      </p>

      <h2>Ley aplicable</h2>
      <p>
        Esta web se rige por la ley española. Si eres consumidor, en caso de conflicto puedes acudir a los
        tribunales de tu domicilio.
      </p>
    </>
  );
}
