import styles from "../pendiente.module.css";

export const metadata = { title: "Privacidad — PliegoStickers" };

/** S-06: igual que las condiciones, falta el responsable del tratamiento. */
export default function Privacidad() {
  return (
    <>
      <h1>Política de privacidad</h1>

      <p className={styles.aviso}>
        <strong>Pendiente de redactar.</strong> Falta el responsable del tratamiento, que son
        los datos fiscales de la empresa.
      </p>

      <h2>Lo que la tienda recoge hoy, y para qué</h2>
      <ul>
        <li>
          <strong>Las imágenes que sube el cliente</strong>, para imprimir sus stickers. Se
          guardan en Cloudinary.
        </li>
        <li>
          <strong>Nombre, correo, teléfono y dirección</strong>, recogidos en el paso de envío,
          para poder mandar el pedido y avisar de su estado. El teléfono lo pide el
          transportista para el reparto.
        </li>
        <li>
          <strong>Ningún dato de tarjeta.</strong> El pago lo procesa un proveedor externo y
          esos datos no pasan por esta tienda ni se guardan aquí.
        </li>
      </ul>
    </>
  );
}
