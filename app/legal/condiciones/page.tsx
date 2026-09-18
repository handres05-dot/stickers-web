import styles from "../pendiente.module.css";

export const metadata = { title: "Condiciones de venta — PliegoStickers" };

/**
 * S-06: estos textos no se pueden escribir todavía porque dependen de los
 * datos fiscales reales de la empresa, que faltan. La página existe para
 * que el enlace del paso 4 no lleve a ninguna parte, y dice exactamente lo
 * que falta en vez de fingir un texto legal.
 */
export default function Condiciones() {
  return (
    <>
      <h1>Condiciones de venta</h1>

      <p className={styles.aviso}>
        <strong>Pendiente de redactar.</strong> Este texto necesita los datos fiscales de la
        empresa (nombre o razón social, NIF y domicilio), que todavía no están. Sin ellos no se
        puede publicar la tienda en España.
      </p>

      <h2>Lo que ya está decidido y tendrá que constar aquí</h2>
      <ul>
        <li>Los pliegos se imprimen a medida con los diseños del cliente.</li>
        <li>
          Por ser un producto personalizado, <strong>no hay derecho de desistimiento</strong>:
          no se admiten devoluciones una vez impreso. El cliente lo acepta expresamente antes
          de pagar.
        </li>
        <li>
          Si el pedido llega dañado, mal impreso o no corresponde con lo pedido, se rehace sin
          coste.
        </li>
        <li>El plazo de producción es de 1 a 2 días laborables desde el pago.</li>
        <li>Los precios se muestran en euros.</li>
      </ul>
    </>
  );
}
