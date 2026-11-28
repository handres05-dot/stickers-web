import Link from "next/link";
import styles from "./FichaPedido.module.css";
import { SheetPreview } from "@/components/editor/SheetPreview";
import { disenoEditorDesde } from "@/components/editor/desdeResumen";
import { BotonSiguiente } from "./BotonSiguiente";
import { formatearEuros } from "@/lib/money";
import { haceCuanto } from "@/lib/fechas";
import { NOMBRE_ESTADO, SIGUIENTE_PASO, type DetallePedido } from "@/lib/admin/pedidos";
import type { PliegoResumen } from "@/lib/orders";
import { materialesDePedido } from "@/lib/production/pdf";

/**
 * Un pedido, tal y como se ve en la lista de trabajo.
 *
 * La ficha está ordenada por lo que se pregunta al mirarla: **qué hay que
 * imprimir** (la hoja, que es el producto y se ve de un vistazo), **para
 * quién y desde cuándo**, **cuánto deja**, y **qué botón hay que pulsar
 * cuando esté hecho**. Un solo botón principal: el paso siguiente, no una
 * lista de estados entre los que elegir.
 */
/** "1 hoja con 20 stickers, impresa 3 veces": el trabajo, en una frase. */
function frasePliego(pliego: PliegoResumen): string {
  const distintas = pliego.calculo.hojas.length;
  const stickers = pliego.calculo.stickersPorJuego;

  const hojas =
    distintas === 1 ? "1 hoja" : `${distintas} hojas distintas`;
  const contenido = `${hojas} con ${stickers} ${stickers === 1 ? "sticker" : "stickers"}`;

  if (pliego.copiasCompletas === 1) return contenido;
  return `${contenido}, ${distintas === 1 ? "impresa" : "impresas"} ${pliego.copiasCompletas} veces`;
}

export function FichaPedido({ detalle }: { detalle: DetallePedido }) {
  const { resumen } = detalle;
  const siguiente = SIGUIENTE_PASO[detalle.estado];
  const stickers = resumen.stickersTotales;
  const hojas = resumen.hojasTotales;
  const hayVariasPartes =
    resumen.pliegos.length > 1 || resumen.pliegos.some((p) => p.copiasCompletas > 1);

  return (
    <article className={`tarjeta ${styles.ficha} ${detalle.conRetraso ? styles.tarde : ""}`}>
      {/* Lo que se sale del plazo se dice primero y sin rodeos: es lo único
          de esta ficha que puede acabar en una reclamación. */}
      {detalle.conRetraso && (
        <p className={styles.avisoTarde}>
          Lleva <strong>{detalle.diasEsperando} días laborables</strong> esperando. Al cliente
          le prometimos {resumen.produccion.diasMax}.
        </p>
      )}

      <div className={styles.cuerpo}>
        <div className={styles.hojas}>
          {resumen.pliegos.map((pliego) =>
            pliego.calculo.hojas.map((hoja, i) => (
              <SheetPreview
                key={`${pliego.id}-${i}`}
                disenos={pliego.disenos.map(disenoEditorDesde)}
                colocadas={hoja.colocadas}
                fondoCuadros={false}
                cotas={false}
                compacta
                etiqueta={pliego.acabado.nombre}
              />
            )),
          )}
        </div>

        <div className={styles.datos}>
          <div className={styles.encabezado}>
            <Link href={`/admin/pedidos/${resumen.codigo}`} className={`dato ${styles.codigo}`}>
              {resumen.codigo}
            </Link>
            <span className={styles.estado}>{NOMBRE_ESTADO[detalle.estado]}</span>
          </div>

          <p className={styles.cliente}>
            {detalle.nombre ?? detalle.email ?? "Sin nombre ni correo (invitado)"}
            <span className={styles.cuando}>
              {detalle.pagadoEn
                ? ` · pagó ${haceCuanto(detalle.pagadoEn)}`
                : ` · empezado ${haceCuanto(detalle.creadoEn)}`}
            </span>
          </p>

          {/* Una línea por pliego, dicha como se trabaja: si una hoja va
              tres veces, eso es "una hoja impresa tres veces", no "tres
              hojas". Confundirlo es imprimir tres diseños distintos por
              error. */}
          <ul className={styles.trabajo}>
            {resumen.pliegos.map((pliego) => (
              <li key={pliego.id}>
                <strong>{pliego.acabado.nombre}</strong>: {frasePliego(pliego)}
              </li>
            ))}
          </ul>

          {/* El total solo aporta cuando hay varios pliegos o copias; si
              no, repite palabra por palabra la línea de arriba. */}
          {hayVariasPartes && (
            <p className={styles.totalTrabajo}>
              En total: <span className="dato">{hojas}</span>{" "}
              {hojas === 1 ? "hoja para imprimir" : "hojas para imprimir"} y{" "}
              <span className="dato">{stickers}</span> stickers para cortar.
            </p>
          )}

          {/* FR-044: la nota del cliente es una instruccion, no un adorno.
              Va antes que las medidas y con marco propio, para que no se
              lea por encima. */}
          {resumen.pliegos
            .filter((pliego) => pliego.nota)
            .map((pliego) => (
              <p key={pliego.id} className={styles.nota}>
                <span className={styles.notaTitulo}>
                  Nota del cliente
                  {resumen.pliegos.length > 1 && ` · ${pliego.acabado.nombre}`}
                </span>
                {pliego.nota}
              </p>
            ))}

          <ul className={styles.medidas}>
            {resumen.pliegos.flatMap((pliego) =>
              pliego.disenos.map((diseno) => (
                <li key={diseno.id} className={diseno.aviso ? styles.medidaAvisa : ""}>
                  <span className="dato">
                    {diseno.anchoMm} × {diseno.altoMm} mm
                  </span>{" "}
                  ×<span className="dato">{diseno.colocadas}</span>
                  {diseno.aviso && (
                    <span className={styles.aviso}> · poca resolución</span>
                  )}
                </li>
              )),
            )}
          </ul>

          {/* FR-040: en una sola frase, porque en el trabajo diario nadie
              lee una tabla. La tabla está en el detalle, para quien quiera
              comprobarla. */}
          <p className={styles.dinero}>
            Cobras <span className="dato">{formatearEuros(resumen.totalCents)}</span>, te cuesta{" "}
            <span className="dato">{formatearEuros(detalle.costeCents)}</span>, te quedan{" "}
            <strong className={`dato ${detalle.margenCents < 0 ? styles.perdida : ""}`}>
              {formatearEuros(detalle.margenCents)}
            </strong>
            .
          </p>

          <div className={styles.acciones}>
            {siguiente && (
              <BotonSiguiente
                codigo={resumen.codigo}
                estado={siguiente.estado}
                accion={siguiente.accion}
                pideSeguimiento={siguiente.estado === "enviado" && !resumen.envio?.puntoId}
              />
            )}
            {materialesDePedido(resumen.pliegos).map((material) => (
              <a
                key={material.acabadoId}
                href={`/admin/pedidos/${resumen.codigo}/pdf?acabado=${material.acabadoId}`}
                className={`boton boton--secundario ${styles.pdf}`}
              >
                PDF · {material.nombre}
              </a>
            ))}
            <Link href={`/admin/pedidos/${resumen.codigo}`} className={styles.verMas}>
              Ver el pedido entero
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
