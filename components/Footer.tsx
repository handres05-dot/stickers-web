import styles from "./Footer.module.css";
import { enlacesDeContacto } from "@/lib/contacto";

export function Footer() {
  const contacto = enlacesDeContacto();

  return (
    <footer className={styles.footer}>
      <div className={styles.interior}>
        <div>
          <p className={styles.marca}>
            Pliego<span className={styles.marcaAcento}>Stickers</span>
          </p>
          <p className={styles.nota}>
            Pliegos de stickers personalizados, impresos y enviados desde España.
          </p>
        </div>

        {contacto.length > 0 && (
          <nav aria-label="Contacto">
            <p className={styles.titulo}>Contacto</p>
            <ul className={styles.lista}>
              {contacto.map((enlace) => (
                <li key={enlace.nombre}>
                  <a
                    href={enlace.url}
                    target={enlace.externo ? "_blank" : undefined}
                    rel={enlace.externo ? "noreferrer" : undefined}
                  >
                    {enlace.nombre}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div>
          <p className={styles.titulo}>Legal</p>
          {/* S-06: datos legales pendientes. Obligatorios (LSSI-CE) antes de
              operar de verdad; no bloquean el desarrollo. */}
          <p className={styles.pendiente}>
            Aviso legal, privacidad y condiciones de venta: pendientes de los
            datos fiscales de la empresa.
          </p>
        </div>
      </div>
    </footer>
  );
}
