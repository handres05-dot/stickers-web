import Image from "next/image";
import Link from "next/link";
import styles from "./Header.module.css";
import { SelectorIdioma } from "./idioma/SelectorIdioma";
import { idiomaActual } from "@/lib/idioma/servidor";

// identidad-visual.md v2: en móvil, solo logo y una acción. Los enlaces de
// contacto (FR-028) viven en el pie, donde no compiten con la compra.
export async function Header() {
  const ca = (await idiomaActual()) === "ca";
  return (
    <header className={styles.header}>
      <div className={styles.interior}>
        <Link href="/" className={styles.logo} aria-label="Sticker Planet">
          <Image
            src="/logo-sticker-planet.svg"
            alt="Sticker Planet"
            width={96}
            height={75}
            className={styles.logoImg}
            priority
          />
        </Link>

        <nav className={styles.nav} aria-label="Principal">
          <Link href="/pedido" className={styles.navLink}>
            {ca ? "La meva comanda" : "Mi pedido"}
          </Link>
          <SelectorIdioma />
          <Link href="/editor" className={styles.accion}>
            Crear
          </Link>
        </nav>
      </div>
    </header>
  );
}
