import { ACTUALIZADO, AvisoDeDatos, Dato } from "@/components/legal/Dato";
import { IndiceLegal } from "@/components/legal/IndiceLegal";
import styles from "@/components/legal/Legal.module.css";
import { db } from "@/lib/db";
import { idiomaActual } from "@/lib/idioma/servidor";
import { datosDeEmpresa } from "@/lib/legal/empresa";

export async function generateMetadata() {
  return {
    title: (await idiomaActual()) === "ca" ? "Condicions de venda — Visual" : "Condiciones de venta — Visual",
  };
}

// El plazo sale de los ajustes del panel: si julio lo cambia, cambia aquí.
export const dynamic = "force-dynamic";

/**
 * Condiciones de venta. Lo que dicen tiene que ser lo que hace la tienda:
 * si cambia el envío, el pago o el plazo, se cambia también aquí.
 */
export default async function Condiciones() {
  const idioma = await idiomaActual();
  const datos = datosDeEmpresa();
  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });
  const min = ajustes?.diasProduccionMin ?? 1;
  const max = ajustes?.diasProduccionMax ?? 2;
  const d = (campo: Parameters<typeof Dato>[0]["campo"]) => <Dato datos={datos} campo={campo} idioma={idioma} />;

  if (idioma === "ca") {
    const plazo = min === max ? `${min} ${min === 1 ? "dia feiner" : "dies feiners"}` : `${min} a ${max} dies feiners`;
    return (
      <>
        <IndiceLegal idioma="ca" />
        <h1>Condicions de venda</h1>
        <p className={styles.fecha}>Última actualització: {ACTUALIZADO.ca}</p>
        <AvisoDeDatos datos={datos} idioma="ca" />

        <h2>Qui et ven</h2>
        <p>
          {d("titular")}, amb NIF {d("nif")} i domicili a {d("domicilio")}. Per a qualsevol cosa de la teva
          comanda, escriu a {d("email")} indicant-ne el codi.
        </p>

        <h2>Què compres</h2>
        <p>
          Adhesius impresos amb els dissenys que puges, en fulls A3 del material que triïs. Te&apos;ls enviem
          solts, ja retallats un a un. Abans de pagar veus com queda cada full.
        </p>
        <p>
          Els colors impresos poden variar una mica respecte als de la pantalla, perquè cada pantalla els mostra
          d&apos;una manera. Abans d&apos;imprimir revisem cada comanda: si veiem alguna cosa que pugui sortir
          malament, t&apos;escrivim abans de continuar.
        </p>

        <h2>Preu</h2>
        <ul>
          <li>Els preus són en euros i porten l&apos;IVA inclòs.</li>
          <li>
            Es cobra per full segons el material, i cada full començat es cobra sencer. Si un full porta molts
            adhesius, s&apos;hi suma un suplement de tall.
          </li>
          <li>L&apos;enviament es cobra a part. Veus el preu exacte de tot abans de pagar.</li>
        </ul>

        <h2>Pagament</h2>
        <p>
          Es paga amb targeta, Apple Pay o Google Pay, a través de Stripe. La comanda queda confirmada quan rebem el
          pagament, i t&apos;ho diem per correu.
        </p>

        <h2>Termini i enviament</h2>
        <ul>
          <li>
            Imprimim, retallem i preparem la comanda en {plazo} des que la revisem. Després hi has de sumar el que
            trigui Correos.
          </li>
          <li>Enviem a la Península i a les Illes Balears. Ara mateix no enviem a Canàries, Ceuta ni Melilla.</li>
          <li>Quan l&apos;enviem, t&apos;arriba un correu amb el número de seguiment.</li>
        </ul>

        <h2>No hi ha devolucions per desistiment</h2>
        <p>
          Els adhesius es fan a mida amb els teus dissenys, així que no tens el dret de desistiment de 14 dies
          (article 103.c de la Llei general per a la defensa dels consumidors i usuaris). Et demanem que ho
          acceptis expressament abans de pagar.
        </p>

        <h2>Si alguna cosa surt malament</h2>
        <p>
          Si la comanda arriba malmesa, mal impresa o no és el que vas demanar, escriu-nos amb una foto i el codi.
          La tornem a fer sense cost, i si no es pot, et tornem els diners. Això no treu res a la garantia legal de
          conformitat de tres anys que et donen les lleis de consum.
        </p>
        <p>
          Si no quedes satisfet amb la nostra resposta, pots presentar una reclamació a l&apos;Agència Catalana
          del Consum o a l&apos;oficina de consum del teu municipi.
        </p>

        <h2>Llei aplicable</h2>
        <p>Aquestes condicions es regeixen per la llei espanyola.</p>
      </>
    );
  }

  const plazo = min === max ? `${min} ${min === 1 ? "día hábil" : "días hábiles"}` : `${min} a ${max} días hábiles`;
  return (
    <>
      <IndiceLegal idioma="es" />
      <h1>Condiciones de venta</h1>
      <p className={styles.fecha}>Última actualización: {ACTUALIZADO.es}</p>
      <AvisoDeDatos datos={datos} idioma="es" />

      <h2>Quién te vende</h2>
      <p>
        {d("titular")}, con NIF {d("nif")} y domicilio en {d("domicilio")}. Para cualquier cosa de tu pedido,
        escribe a {d("email")} indicando su código.
      </p>

      <h2>Qué compras</h2>
      <p>
        Stickers impresos con los diseños que subes, en hojas A3 del material que elijas. Te los enviamos sueltos,
        ya cortados uno a uno. Antes de pagar ves cómo queda cada hoja.
      </p>
      <p>
        Los colores impresos pueden variar un poco respecto a los de la pantalla, porque cada pantalla los muestra
        de una forma. Antes de imprimir revisamos cada pedido: si vemos algo que pueda salir mal, te escribimos
        antes de seguir.
      </p>

      <h2>Precio</h2>
      <ul>
        <li>Los precios están en euros y llevan el IVA incluido.</li>
        <li>
          Se cobra por hoja según el material, y cada hoja empezada se cobra entera. Si una hoja lleva muchos
          stickers, se suma un suplemento de corte.
        </li>
        <li>El envío se cobra aparte. Ves el precio exacto de todo antes de pagar.</li>
      </ul>

      <h2>Pago</h2>
      <p>
        Se paga con tarjeta, Apple Pay o Google Pay, a través de Stripe. El pedido queda confirmado cuando
        recibimos el pago, y te lo decimos por correo.
      </p>

      <h2>Plazo y envío</h2>
      <ul>
        <li>
          Imprimimos, cortamos y preparamos el pedido en {plazo} desde que lo revisamos. Después hay que sumar lo
          que tarde Correos.
        </li>
        <li>Enviamos a la península y a Baleares. Por ahora no enviamos a Canarias, Ceuta ni Melilla.</li>
        <li>Cuando lo enviamos, te llega un correo con el número de seguimiento.</li>
      </ul>

      <h2>No hay devoluciones por desistimiento</h2>
      <p>
        Los stickers se hacen a medida con tus diseños, así que no tienes el derecho de desistimiento de 14 días
        (artículo 103.c de la Ley General para la Defensa de los Consumidores y Usuarios). Te pedimos que lo
        aceptes expresamente antes de pagar.
      </p>

      <h2>Si algo sale mal</h2>
      <p>
        Si el pedido llega dañado, mal impreso o no es lo que pediste, escríbenos con una foto y el código. Lo
        rehacemos sin coste, y si no se puede, te devolvemos el dinero. Esto no quita nada a la garantía legal de
        conformidad de tres años que te dan las leyes de consumo.
      </p>
      <p>
        Si no te convence nuestra respuesta, puedes presentar una reclamación en la Agència Catalana del Consum o
        en la oficina de consumo de tu municipio.
      </p>

      <h2>Ley aplicable</h2>
      <p>Estas condiciones se rigen por la ley española.</p>
    </>
  );
}
