import Link from "next/link";
import type { Idioma } from "@/lib/idioma";
import styles from "./Legal.module.css";

export const PAGINAS_LEGALES = [
  { href: "/legal/aviso", es: "Aviso legal", ca: "Avís legal" },
  { href: "/legal/condiciones", es: "Condiciones de venta", ca: "Condicions de venda" },
  { href: "/legal/privacidad", es: "Privacidad y cookies", ca: "Privacitat i galetes" },
] as const;

export function IndiceLegal({ idioma }: { idioma: Idioma }) {
  return (
    <nav aria-label={idioma === "ca" ? "Textos legals" : "Textos legales"}>
      <ul className={styles.indice}>
        {PAGINAS_LEGALES.map((p) => (
          <li key={p.href}>
            <Link href={p.href}>{p[idioma]}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
