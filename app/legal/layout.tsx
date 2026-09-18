import styles from "./layout.module.css";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return <div className={`contenedor ${styles.pagina}`}>{children}</div>;
}
