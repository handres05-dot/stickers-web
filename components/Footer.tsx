import Link from "next/link";
import styles from "./Footer.module.css";
import { PAGINAS_LEGALES } from "./legal/IndiceLegal";
import { enlacesDeContacto } from "@/lib/contacto";
import { idiomaActual } from "@/lib/idioma/servidor";

export async function Footer() {
  const contacto = enlacesDeContacto();
  const ca = (await idiomaActual()) === "ca";

  return (
    <footer className={styles.footer}>
      <div className={styles.interior}>
        <div>
          <p className={styles.marca}>
            Visual<span className={styles.marcaAcento}>.</span>
          </p>
          <p className={styles.nota}>
            {ca
              ? "Fulls d'adhesius personalitzats, impresos i enviats des d'Espanya."
              : "Pliegos de stickers personalizados, impresos y enviados desde España."}
          </p>
        </div>

        {contacto.length > 0 && (
          <nav aria-label={ca ? "Contacte" : "Contacto"}>
            <p className={styles.titulo}>{ca ? "Contacte" : "Contacto"}</p>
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
          <ul className={styles.lista}>
            {PAGINAS_LEGALES.map((p) => (
              <li key={p.href}>
                <Link href={p.href}>{ca ? p.ca : p.es}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
