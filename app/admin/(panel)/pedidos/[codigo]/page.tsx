import Link from "next/link";
import { colorDeBorde } from "@/lib/piezas/limites";

/** Para el panel: el color del borde en palabras. */
const NOMBRE_COLOR_BORDE = {
  blanco: "blanco",
  negro: "negro",
  rojo: "rojo",
  amarillo: "amarillo",
  azul: "azul",
  rosa: "rosa",
} as const;
import { notFound } from "next/navigation";
import { detalleDePedido, NOMBRE_ESTADO, SIGUIENTE_PASO } from "@/lib/admin/pedidos";
import { SheetPreview } from "@/components/editor/SheetPreview";
import { disenoEditorDesde } from "@/components/editor/desdeResumen";
import { BotonSiguiente } from "@/components/admin/BotonSiguiente";
import { AccionPapelera } from "@/components/admin/AccionPapelera";
import { CambiarEstado } from "./CambiarEstado";
import { DevolverDinero } from "./DevolverDinero";
import { devolucionesDe } from "@/lib/admin/reembolsos";
import { formatearEuros } from "@/lib/money";
import { fechaLarga, haceCuanto } from "@/lib/fechas";
import { enlaceWhatsApp, mensajeParaPedido } from "@/lib/whatsapp";
import { materialesDePedido } from "@/lib/production/pdf";
import styles from "./page.module.css";

/**
 * Un pedido entero (FR-026, FR-040).
 *
 * Aquí se viene a dos cosas: comprobar qué hay que imprimir antes de
 * mandarlo a la máquina, y ver si ese pedido deja dinero. En ese orden.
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
  const devoluciones = await devolucionesDe(codigo);
  const siguiente = SIGUIENTE_PASO[detalle.estado];
  const materiales = materialesDePedido(resumen.pliegos);
  const whatsapp = resumen.envio
    ? enlaceWhatsApp(
        resumen.envio.telefono,
        mensajeParaPedido(resumen.codigo, resumen.envio.nombre),
      )
    : null;

  return (
    <>
      <p className={styles.volver}>
        <Link href="/admin/pedidos">← Todos los pedidos</Link>
      </p>

      <header className={styles.cabecera}>
        <h1 className={`dato ${styles.codigo}`}>{resumen.codigo}</h1>
        <span className={styles.estado}>{NOMBRE_ESTADO[detalle.estado]}</span>
      </header>

      <p className={styles.meta}>
        {detalle.nombre && <strong className={styles.nombre}>{detalle.nombre}</strong>}
        {detalle.nombre && detalle.email && " · "}
        {detalle.email ?? (detalle.nombre ? null : "Compró como invitado, sin correo")}
        <br />
        {detalle.pagadoEn ? (
          <>
            Pagado {haceCuanto(detalle.pagadoEn)} · {fechaLarga(detalle.pagadoEn)}
          </>
        ) : (
          <>Empezado {fechaLarga(detalle.creadoEn)}, todavía sin pagar</>
        )}
      </p>

      {detalle.conRetraso && (
        <p className={styles.tarde}>
          Lleva <strong>{detalle.diasEsperando} días laborables</strong> esperando y al cliente
          le prometimos {resumen.produccion.diasMax}. Si no va a salir hoy, merece un correo
          avisando.
        </p>
      )}

      <div className={styles.accionPrincipal}>
        {siguiente && (
          <BotonSiguiente
            codigo={resumen.codigo}
            estado={siguiente.estado}
            accion={siguiente.accion}
            pideSeguimiento={siguiente.estado === "enviado" && !resumen.envio?.puntoId}
          />
        )}

        {/* FR-027 y SDD §5: por material, el PDF para imprimir y, por
            página, los dos cortes en DXF para la Cameo. */}
        {materiales.length > 0 && (
          <p className={styles.pliegoDatos}>
            En Silhouette Studio: marcas de registro activadas con los valores por defecto,
            Preferencias › Importar › DXF › Abrir «Tal cual», abrir el medio corte y añadir el
            perforado con Archivo › Combinar.
          </p>
        )}
        {materiales.map((material) => (
          <div key={material.acabadoId} className={styles.archivosMaterial}>
            <a
              href={`/admin/pedidos/${resumen.codigo}/pdf?acabado=${material.acabadoId}`}
              className={`boton boton--secundario ${styles.descargar}`}
            >
              Imprimir · {material.nombre}
              <span className={styles.paginas}>
                {material.paginas} {material.paginas === 1 ? "página" : "páginas"}
              </span>
            </a>
            {Array.from({ length: material.paginas }, (_, i) =>
              (["medio", "perforado"] as const).map((corte) => (
                <a
                  key={`${i}-${corte}`}
                  href={`/admin/pedidos/${resumen.codigo}/corte?acabado=${material.acabadoId}&pagina=${i + 1}&corte=${corte}`}
                  className={`boton boton--secundario ${styles.descargar}`}
                >
                  {corte === "medio" ? "Medio corte" : "Perforado"} · {material.nombre}
                  <span className={styles.paginas}>página {i + 1} · DXF</span>
                </a>
              )),
            )}
          </div>
        ))}
      </div>

      {/* A dónde va: es lo que hay que copiar en la etiqueta, así que va
          entero y en una sola pieza, listo para seleccionar. */}
      {resumen.envio && (
        <section className={`tarjeta ${styles.bloque}`}>
          <h2 className={styles.bloqueTitulo}>
            {resumen.envio.puntoNombre ? "Va a un punto de recogida" : "A dónde va"}
          </h2>

          {/* Un pedido de recogida se etiqueta distinto: la dirección es la
              del locker y el nombre del cliente va como destinatario dentro.
              Se avisa arriba del todo para que no se despache como si fuera
              a una casa. */}
          {resumen.envio.puntoNombre && (
            <p className={styles.avisoRecogida}>
              El cliente lo recoge él. Esta dirección es la del punto, no la suya.
            </p>
          )}

          <address className={styles.direccion}>
            {resumen.envio.puntoNombre && (
              <>
                <strong>{resumen.envio.puntoNombre}</strong>
                <br />
              </>
            )}
            <strong>{resumen.envio.nombre}</strong>
            <br />
            {resumen.envio.calle}
            {resumen.envio.detalle && `, ${resumen.envio.detalle}`}
            <br />
            <span className="dato">{resumen.envio.codigoPostal}</span> {resumen.envio.ciudad} (
            {resumen.envio.provincia})
            <br />
            <span className="dato">{resumen.envio.telefono}</span> · {resumen.envio.email}
          </address>

          <p className={styles.metodoEnvio}>
            {resumen.envio.metodoNombre} ·{" "}
            <span className="dato">{formatearEuros(resumen.envio.precioCents)}</span>
          </p>

          {/* FR-045: preguntarle algo al cliente sin buscar su número. */}
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer noopener"
              className={`boton boton--secundario ${styles.whatsapp}`}
            >
              Escribirle por WhatsApp
            </a>
          )}
        </section>
      )}

      {materiales.length > 1 && (
        <p className={styles.notaMateriales}>
          Este pedido lleva <span className="dato">{materiales.length}</span> materiales, así
          que hay un archivo para cada uno: se imprimen por separado y no hay que ir separando
          hojas de un montón mezclado.
        </p>
      )}

      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.bloqueTitulo}>Qué hay que imprimir</h2>

        {resumen.pliegos.map((pliego, indice) => (
          <div key={pliego.id} className={styles.pliego}>
            <p className={styles.pliegoCabecera}>
              <strong>Pliego {indice + 1}</strong>
              <span className={styles.acabado}>{pliego.acabado.nombre}</span>
              <span className={styles.pliegoDatos}>
                <span className="dato">{pliego.calculo.hojas.length}</span>{" "}
                {pliego.calculo.hojas.length === 1 ? "hoja" : "hojas"} ·{" "}
                <span className="dato">{pliego.calculo.stickersPorJuego}</span> stickers
                {pliego.copiasCompletas > 1 && (
                  <>
                    {" · imprimir "}
                    <span className="dato">{pliego.copiasCompletas}</span> veces
                  </>
                )}
              </span>
            </p>

            {/* FR-044: antes de la hoja, porque puede cambiar lo que hay
                que hacer con ella. */}
            {pliego.nota && (
              <p className={styles.nota}>
                <span className={styles.notaTitulo}>Nota del cliente</span>
                {pliego.nota}
              </p>
            )}

            {/* La hoja, a escala real y con las piezas donde van de verdad:
                es la comprobación que evita imprimir algo mal. */}
            <div className={styles.hojas}>
              {pliego.calculo.hojas.map((hoja, i) => (
                <SheetPreview
                  key={i}
                  disenos={pliego.disenos.map(disenoEditorDesde)}
                  colocadas={hoja.colocadas}
                  fondoCuadros={false}
                  // Las cotas se apilan encima del dibujo cuando la hoja se
                  // ve pequeña. Las medidas están aquí debajo, en grande y
                  // sin taparse: la hoja sirve para comprobar el acomodo.
                  cotas={false}
                  etiqueta={
                    pliego.calculo.hojas.length > 1
                      ? `Hoja ${i + 1} de ${pliego.calculo.hojas.length}`
                      : undefined
                  }
                />
              ))}
            </div>

            <ul className={styles.disenos}>
              {pliego.disenos.map((diseno) => (
                <li key={diseno.id}>
                  <span className={`dato ${styles.medida}`}>
                    {diseno.anchoMm} × {diseno.altoMm} mm
                  </span>
                  <span className={styles.copias}>
                    ×<span className="dato">{diseno.colocadas}</span>
                  </span>
                  <span className={styles.herramientas}>
                    {diseno.sinFondo ? "fondo quitado" : "con su fondo"}
                    {diseno.sinMargenes && " · recortado al dibujo"}
                    {diseno.bordeMm > 0 &&
                      ` · borde ${NOMBRE_COLOR_BORDE[colorDeBorde(diseno.bordeColor)]} de ${diseno.bordeMm} mm`}
                  </span>
                  {diseno.aviso && (
                    <span className={styles.avisoResolucion}>
                      Poca resolución: a {diseno.aviso.ladoActualMm} mm saldrá algo pixelada
                      (aguanta bien hasta {diseno.aviso.ladoMaximoMm} mm). El cliente ya lo vio
                      antes de pagar.
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* FR-040: cada línea se puede rehacer con una calculadora, que es lo
          que hace que uno se fíe del número de abajo. */}
      <section className={`tarjeta ${styles.bloque}`}>
        <h2 className={styles.bloqueTitulo}>Lo que deja este pedido</h2>

        <table className={styles.tabla}>
          <thead>
            <tr>
              <th scope="col">Pliego</th>
              <th scope="col">Cobras</th>
              <th scope="col">Te cuesta</th>
              <th scope="col">Te queda</th>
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
                <td className="dato">{formatearEuros(linea.cobradoCents - linea.costeCents)}</td>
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
              <td className={`dato ${detalle.margenCents < 0 ? styles.perdida : ""}`}>
                {formatearEuros(detalle.margenCents)}
              </td>
            </tr>
          </tfoot>
        </table>

        {detalle.margenCents < 0 && (
          <p className={styles.avisoPerdida}>
            Este pedido te cuesta más de lo que cobras. Revisa el precio del acabado o los
            costes que tienes puestos para ese material.
          </p>
        )}

        <p className={styles.notaCostes}>
          El coste sale de lo que hayas puesto en <strong>Precios</strong>: papel,
          impresión y arranque del plóter por hoja, el corte según los metros que
          recorre la cuchilla, la manipulación por pieza y el fijo de cada pedido.
          Todavía no incluye el envío, y se calcula con los costes de hoy: si sube el
          papel, este pedido parecerá dejar menos de lo que dejó.
        </p>
      </section>

      {/* Devolver dinero tampoco es lo normal: abierto solo a propósito, y
          abierto de entrada si ya hubo devoluciones, para verlas. */}
      {devoluciones && devoluciones.cobradoCents !== null && (
        <details className={styles.avanzado} open={devoluciones.lista.length > 0}>
          <summary>
            Devolver dinero
            {devoluciones.reembolsadoCents > 0 &&
              ` (devuelto ${formatearEuros(devoluciones.reembolsadoCents)} de ${formatearEuros(devoluciones.cobradoCents)})`}
          </summary>
          <p className={styles.avanzadoNota}>
            El dinero vuelve a la tarjeta con la que pagó el cliente, y le llega un correo en su idioma.
            Si cancelas, el pedido deja de estar en la cola de trabajo.
          </p>
          {devoluciones.lista.length > 0 && (
            <ul className={styles.historial}>
              {devoluciones.lista.map((r) => (
                <li key={r.referencia}>
                  {fechaLarga(r.creadoEn)}: {formatearEuros(r.importeCents)}
                  {r.cancela ? ", con cancelación" : ""}. {r.motivo}
                  {r.correoEnviado ? "" : " (sin correo al cliente)"}
                </li>
              ))}
            </ul>
          )}
          <DevolverDinero
            codigo={resumen.codigo}
            devolvibleCents={devoluciones.devolvibleCents}
            sePuedeCancelar={detalle.estado === "pagado" || detalle.estado === "en_produccion"}
          />
        </details>
      )}

      {/* Retroceder no es lo normal, así que no compite con el botón de
          arriba: está, pero hay que abrirlo a propósito. */}
      <details className={styles.avanzado}>
        <summary>Cambiar el estado a mano</summary>
        {detalle.estado === "cancelado" ? (
          <p className={styles.avanzadoNota}>Este pedido está cancelado: ya no cambia de estado.</p>
        ) : (
          <>
            <p className={styles.avanzadoNota}>
              Para cuando algo se sale de lo normal: un pedido que hay que volver atrás, o uno que
              se marcó sin querer.
            </p>
            <CambiarEstado codigo={resumen.codigo} estadoActual={detalle.estado} />
          </>
        )}

        <div className={styles.papelera}>
          <p className={styles.avanzadoNota}>
            Quitarlo de en medio sin perderlo. Se queda en la papelera y vuelve cuando quieras.
          </p>
          <AccionPapelera codigo={resumen.codigo} accion="mandar" />
        </div>
      </details>
    </>
  );
}
