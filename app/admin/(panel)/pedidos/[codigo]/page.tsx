import Link from "next/link";
import { notFound } from "next/navigation";
import { detalleDePedido, esEstado, NOMBRE_ESTADO } from "@/lib/admin/pedidos";
import { formatearEuros } from "@/lib/money";
import { CambiarEstado } from "./CambiarEstado";
import styles from "./page.module.css";

/**
 * Detalle de un pedido: qué hay que producir y cuánto deja (FR-026, FR-040).
 *
 * El cobro y el coste van uno al lado del otro a propósito. Ver solo lo
 * cobrado no dice si el negocio gana dinero; es la resta la que lo dice.
 */
export default async function PedidoDetalle({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const detalle = await detalleDePedido(codigo);
  if (!detalle) notFound();

  const { resumen, desglose } = detalle;
  const estado = esEstado(resumen.estado) ? resumen.estado : "borrador";

  return (
    <>
      <p className={styles.volver}>
        <Link href="/admin/pedidos">← Todos los pedidos</Link>
      </p>

      <header className={styles.cabecera}>
        <h1 className={`dato ${styles.codigo}`}>{resumen.codigo}</h1>
        <p className={styles.meta}>
          {detalle.email ?? "Compra como invitado"} · {fechaLarga(detalle.creadoEn)}
        </p>
      </header>

      <CambiarEstado codigo={resumen.codigo} estadoActual={estado} />

      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.bloqueTitulo}>Qué hay que producir</h2>

        <ul className={styles.pliegos}>
          {resumen.pliegos.map((pliego, indice) => (
            <li key={pliego.id} className={styles.pliego}>
              <p className={styles.pliegoCabecera}>
                <strong>Pliego {indice + 1}</strong>
                <span className={styles.acabado}>{pliego.acabado.nombre}</span>
                <span className={styles.pliegoDatos}>
                  <span className="dato">{pliego.calculo.hojas.length}</span>{" "}
                  {pliego.calculo.hojas.length === 1 ? "hoja" : "hojas"} ·{" "}
                  <span className="dato">{pliego.calculo.stickersPorJuego}</span> stickers
                  {pliego.copiasCompletas > 1 && (
                    <>
                      {" "}
                      · <span className="dato">×{pliego.copiasCompletas}</span>
                    </>
                  )}
                </span>
              </p>

              <ul className={styles.disenos}>
                {pliego.disenos.map((diseno) => (
                  <li key={diseno.id}>
                    <span className="dato">
                      {diseno.anchoMm} × {diseno.altoMm} mm
                    </span>{" "}
                    · <span className="dato">{diseno.colocadas}</span> copias
                    {diseno.sinFondo && " · sin fondo"}
                    {diseno.sinMargenes && " · recortado"}
                    {diseno.bordeMm > 0 && ` · borde ${diseno.bordeMm} mm`}
                    {diseno.aviso && (
                      <span className={styles.avisoResolucion}>
                        {" "}
                        · ojo: solo da para {diseno.aviso.ladoMaximoMm} mm
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {/* FR-040: el desglose. Cada línea se puede comprobar con una
          calculadora, que es lo que hace que el dueño se fíe del número. */}
      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.bloqueTitulo}>Lo que se cobra y lo que cuesta</h2>

        <table className={styles.tabla}>
          <thead>
            <tr>
              <th scope="col">Pliego</th>
              <th scope="col">Cobrado</th>
              <th scope="col">Cuesta</th>
              <th scope="col">Queda</th>
            </tr>
          </thead>
          <tbody>
            {desglose.map((linea, indice) => (
              <tr key={linea.id}>
                <th scope="row">
                  {indice + 1} · {linea.acabado}
                </th>
                <td className="dato">{formatearEuros(linea.cobradoCents)}</td>
                <td className="dato">{formatearEuros(linea.costeCents)}</td>
                <td className="dato">
                  {formatearEuros(linea.cobradoCents - linea.costeCents)}
                </td>
              </tr>
            ))}
            <tr className={styles.filaFija}>
              <th scope="row">Embalaje y etiqueta</th>
              <td className="dato">—</td>
              <td className="dato">{formatearEuros(detalle.costeFijoCents)}</td>
              <td className="dato">{formatearEuros(-detalle.costeFijoCents)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="dato">{formatearEuros(resumen.totalCents)}</td>
              <td className="dato">{formatearEuros(detalle.costeCents)}</td>
              <td className={`dato ${detalle.margenCents < 0 ? styles.perdida : styles.gana}`}>
                {formatearEuros(detalle.margenCents)}
              </td>
            </tr>
          </tfoot>
        </table>

        {detalle.margenCents < 0 && (
          <p className={styles.avisoPerdida}>
            Este pedido cuesta más de lo que cobra. Revisa los tramos de precio del acabado o
            los costes que tienes puestos.
          </p>
        )}

        <p className={styles.notaCostes}>
          El coste sale de lo que hayas configurado por material (hoja e impresión), de la
          manipulación por sticker y del fijo por pedido. Todavía no incluye el envío.
        </p>
      </section>
    </>
  );
}

function fechaLarga(valor: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(valor);
}
