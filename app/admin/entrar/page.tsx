import { redirect } from "next/navigation";
import { configuracionAdmin, haySesionAdmin } from "@/lib/admin/acceso";
import { FormularioEntrada } from "./FormularioEntrada";
import styles from "./page.module.css";

export const metadata = { title: "Entrar al panel" };

// Se comprueba en cada visita si ya hay sesión, para no enseñar el
// formulario a quien ya ha entrado.
export const dynamic = "force-dynamic";

export default async function EntrarPage() {
  if (await haySesionAdmin()) redirect("/admin");

  const configurado = configuracionAdmin() !== null;

  return (
    <div className={`contenedor ${styles.pagina}`}>
      <section className={`tarjeta ${styles.caja}`}>
        <h1 className={styles.titulo}>Panel</h1>

        {configurado ? (
          <FormularioEntrada />
        ) : (
          // El público de este mensaje es el dueño, no un cliente: aquí sí
          // toca decirle exactamente qué falta y cómo se arregla.
          <div className={styles.sinConfigurar}>
            <p>El panel todavía no tiene contraseña.</p>
            <ol className={styles.pasos}>
              <li>
                Abre una terminal en la carpeta del proyecto y ejecuta{" "}
                <code>npm run admin:clave</code>.
              </li>
              <li>Elige una contraseña; no se guarda en ningún sitio.</li>
              <li>
                Pega en el archivo <code>.env</code> las dos líneas que salen en pantalla.
              </li>
              <li>Reinicia el servidor y vuelve aquí.</li>
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}
