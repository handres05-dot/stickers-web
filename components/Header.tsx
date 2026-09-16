import Link from "next/link";
import styles from "./Header.module.css";
import { enlacesDeContacto } from "@/lib/contacto";

export function Header() {
  const contacto = enlacesDeContacto();

  return (
    <header className={styles.header}>
      <div className={styles.interior}>
        <Link href="/" className={styles.logo}>
          Pliego<span className={styles.logoAcento}>Stickers</span>
        </Link>

        <nav className={styles.nav} aria-label="Principal">
          <Link href="/acabados" className={styles.navLink}>
            Crear sticker
          </Link>
          <Link href="/pedido" className={styles.navLink}>
            Mi pedido
          </Link>
        </nav>

        {contacto.length > 0 && (
          <ul className={styles.contacto}>
            {contacto.map((enlace) => (
              <li key={enlace.nombre}>
                <a
                  href={enlace.url}
                  className={styles.contactoLink}
                  target={enlace.externo ? "_blank" : undefined}
                  rel={enlace.externo ? "noreferrer" : undefined}
                >
                  {enlace.nombre}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}
