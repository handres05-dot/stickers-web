import { rangoDelMes, sumar, ventasDelPeriodo } from "@/lib/admin/ventas";
import { formatearEuros } from "@/lib/money";
import styles from "./page.module.css";

export const metadata = { title: "Ventas — Panel" };
export const dynamic = "force-dynamic";

/** «2026-11» del mes en curso en Madrid, y los once anteriores. */
function ultimosMeses(ahora = new Date()): string[] {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit" })
    .format(ahora)
    .split("-");
  let anio = Number(partes[0]);
  let mes = Number(partes[1]);
  const meses: string[] = [];
  for (let i = 0; i < 12; i++) {
    meses.push(`${anio}-${String(mes).padStart(2, "0")}`);
    mes -= 1;
    if (mes === 0) {
      mes = 12;
      anio -= 1;
    }
  }
  return meses;
}

function nombreDelMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  const texto = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(a, m - 1, 15)),
  );
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Lo que se cobró y se devolvió cada mes, con el IVA ya separado, y el CSV
 * para el gestor. No es la factura: eso lo hace el programa de facturación.
 */
export default async function VentasPage() {
  const meses = ultimosMeses();
  const resumen = await Promise.all(
    meses.map(async (mes) => {
      const rango = rangoDelMes(mes)!;
      const filas = await ventasDelPeriodo(rango.desde, rango.hasta);
      return {
        mes,
        ventas: filas.filter((f) => f.tipo === "venta").length,
        devoluciones: filas.filter((f) => f.tipo === "devolución").length,
        ...sumar(filas),
      };
    }),
  );

  return (
    <>
      <h1 className={styles.titulo}>Ventas</h1>
      <p className={styles.entradilla}>
        Lo cobrado y lo devuelto de cada mes, con la base y el IVA separados. El CSV se abre con
        Excel y es lo que le pasas a tu gestor o importas en el programa de facturación. No es una
        factura.
      </p>

      <div className={`tarjeta ${styles.bloque}`}>
        <table className={styles.tabla}>
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <th scope="col">Pedidos</th>
              <th scope="col">Base</th>
              <th scope="col">IVA</th>
              <th scope="col">Total</th>
              <th scope="col">Archivo</th>
            </tr>
          </thead>
          <tbody>
            {resumen.map((m) => (
              <tr key={m.mes}>
                <th scope="row">{nombreDelMes(m.mes)}</th>
                <td className="dato">
                  {m.ventas}
                  {m.devoluciones > 0 ? ` (${m.devoluciones} dev.)` : ""}
                </td>
                <td className="dato">{formatearEuros(m.baseCents)}</td>
                <td className="dato">{formatearEuros(m.ivaCents)}</td>
                <td className="dato">{formatearEuros(m.totalCents)}</td>
                <td>
                  {m.ventas + m.devoluciones > 0 ? <a href={`/admin/ventas/csv?mes=${m.mes}`}>CSV</a> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.nota}>
        Las devoluciones cuentan el mes en que se hicieron, no el de la venta. El IVA es el tipo
        que tienes puesto ahora en Precios.
      </p>
    </>
  );
}
