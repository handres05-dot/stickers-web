import type { CampoDeEmpresa, DatosDeEmpresa } from "@/lib/legal/empresa";
import { camposQueFaltan } from "@/lib/legal/empresa";
import type { Idioma } from "@/lib/idioma";
import styles from "./Legal.module.css";

const NOMBRE: Record<Idioma, Record<CampoDeEmpresa, string>> = {
  es: { titular: "nombre del titular", nif: "NIF", domicilio: "domicilio", email: "correo de contacto" },
  ca: { titular: "nom del titular", nif: "NIF", domicilio: "domicili", email: "correu de contacte" },
};

/** Un dato de la empresa, o una marca bien visible de que todavía falta. */
export function Dato({ datos, campo, idioma }: { datos: DatosDeEmpresa; campo: CampoDeEmpresa; idioma: Idioma }) {
  const valor = datos[campo];
  if (valor === null) {
    return <mark className={styles.falta}>[falta: {NOMBRE[idioma][campo]}]</mark>;
  }
  if (campo === "email") return <a href={`mailto:${valor}`}>{valor}</a>;
  return <>{valor}</>;
}

/**
 * Arriba de cada página legal mientras falte algún dato: un texto legal a
 * medio hacer tiene que verse a medio hacer.
 */
export function AvisoDeDatos({ datos, idioma }: { datos: DatosDeEmpresa; idioma: Idioma }) {
  const faltan = camposQueFaltan(datos);
  if (faltan.length === 0) return null;
  const lista = faltan.map((c) => NOMBRE[idioma][c]).join(", ");
  return (
    <p className={styles.aviso}>
      {idioma === "ca" ? (
        <>
          <strong>Text provisional.</strong> Hi falten dades de l&apos;empresa ({lista}). Sense elles la
          botiga no pot vendre.
        </>
      ) : (
        <>
          <strong>Texto provisional.</strong> Faltan datos de la empresa ({lista}). Sin ellos la tienda
          no puede vender.
        </>
      )}
    </p>
  );
}

/** «Última actualización»: se cambia a mano cada vez que cambia el texto. */
export const ACTUALIZADO = { es: "28 de noviembre de 2026", ca: "28 de novembre de 2026" } as const;
