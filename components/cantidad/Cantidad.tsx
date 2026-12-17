"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import styles from "./Cantidad.module.css";
import { TEXTOS_CANTIDAD } from "./textos";
import { SheetPreview } from "@/components/editor/SheetPreview";
import type { DisenoEditor } from "@/components/editor/diseno";
import { claveVariante } from "@/components/editor/diseno";
import { AREA_UTIL, SEPARACION_MM, empaquetar } from "@/lib/packing";
import { opcionesDeHojas, piezasPorHojaDe } from "@/lib/cantidad/calculo";
import {
  precioDeHoja,
  precioPliegoCents,
  type ConfiguracionDePrecio,
} from "@/lib/pricing";
import { formatearEuros } from "@/lib/money";
import { anadirAlPedido, quitarFondoLimpio, subirDiseno } from "@/app/editor/actions";
import { FORMATOS_ACEPTADOS, TAMANO_MAXIMO_BYTES } from "@/lib/images/upload";
import {
  COLOR_BORDE_INICIAL,
  NIVEL_BORDE_INICIAL,
  bordeParaNivel,
  ladosDesde,
  rangoLado,
} from "@/lib/piezas/limites";

/**
 * El recorrido corto: un diseño repetido muchas veces (17-12-2026).
 *
 * Es el mismo motor que el editor —el acomodo de `lib/packing` y el precio
 * de `lib/pricing`— con cuatro decisiones en vez de una mesa de trabajo:
 * imagen, tamaño, cuántos y material. Lo que se guarda es un pliego normal,
 * con un solo diseño repetido hasta llenar la hoja y tantas copias completas
 * como hojas lleve el pedido; por eso el panel, el PDF y el corte no se
 * enteran de que esto existe.
 *
 * El fondo se quita solo al subir: quien pide cien pegatinas de su logo no
 * viene a editar nada. Y el borde blanco va puesto de serie, como en el
 * editor, por lo mismo (tapa un recorte que no salió fino y deja sitio a la
 * tolerancia de la cuchilla).
 */

export type AcabadoCantidad = {
  id: string;
  nombre: string;
  precio: ConfiguracionDePrecio;
};

type Subido = {
  publicId: string;
  /** La imagen que subió el cliente, si el recorte creó otra (FR-031). */
  publicIdOriginal: string | null;
  url: string;
  anchoPx: number;
  altoPx: number;
  proporcion: number;
  sinFondo: boolean;
};

type Props = {
  acabados: AcabadoCantidad[];
  tamanosMm: number[];
  minimoHojas: number;
};

export function Cantidad({ acabados, tamanosMm, minimoHojas }: Props) {
  const t = TEXTOS_CANTIDAD[useIdioma()];
  const [subido, setSubido] = useState<Subido | null>(null);
  const [tamanoMm, setTamanoMm] = useState<number | null>(null);
  const [hojas, setHojas] = useState<number | null>(null);
  const [acabadoId, setAcabadoId] = useState<string | null>(null);
  // Lo que el cliente escribe a mano en los dos campos libres. Se guardan
  // como texto para no pelearse con el teclado mientras escribe.
  const [tamanoEscrito, setTamanoEscrito] = useState("");
  const [unidadesEscritas, setUnidadesEscritas] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [fase, setFase] = useState<"quieto" | "subiendo" | "fondo">("quieto");
  const [guardando, iniciarGuardado] = useTransition();
  const inputArchivo = useRef<HTMLInputElement>(null);

  const acabado = acabados.find((a) => a.id === acabadoId) ?? null;

  // Las medidas de la pieza: el lado largo es el tamaño que se elige, y el
  // corto sale de la proporción de la imagen.
  const medida = useMemo(() => {
    if (!subido || !tamanoMm) return null;
    const eje = subido.proporcion >= 1 ? "ancho" : "alto";
    return ladosDesde(tamanoMm, eje, subido.proporcion);
  }, [subido, tamanoMm]);

  const porHoja = medida ? piezasPorHojaDe(medida.anchoMm, medida.altoMm) : 0;

  // Hasta dónde puede estirarse el lado largo con la forma de esta imagen.
  // Son los mismos límites que el editor: de 3 cm a un A4.
  const eje = subido && subido.proporcion < 1 ? "alto" : "ancho";
  const limites = subido ? rangoLado(subido.proporcion, eje) : { min: 30, max: 210 };

  /** Un tamaño escrito a mano, en cm, llevado a milímetros y a sus límites. */
  function ponerTamanoEscrito(texto: string) {
    setTamanoEscrito(texto);
    const cm = Number(texto.replace(",", "."));
    if (!Number.isFinite(cm) || cm <= 0) return;
    const mm = Math.round(cm * 10);
    if (mm < limites.min || mm > limites.max) return;
    setTamanoMm(mm);
    setHojas(null);
    setUnidadesEscritas("");
  }

  /**
   * Una cantidad escrita a mano. Se sube a la hoja llena siguiente: media
   * hoja se imprime, se corta y se paga igual que una entera, así que
   * cobrarla a medias sería cobrar de más por menos stickers.
   */
  function ponerUnidadesEscritas(texto: string) {
    setUnidadesEscritas(texto);
    const pedidas = Math.round(Number(texto));
    if (!Number.isFinite(pedidas) || pedidas < 1 || porHoja < 1) return;
    setHojas(Math.max(minimoHojas, Math.ceil(pedidas / porHoja)));
  }

  const opciones = useMemo(
    () => opcionesDeHojas(porHoja, minimoHojas),
    [porHoja, minimoHojas],
  );

  const bordeMm = medida
    ? bordeParaNivel(NIVEL_BORDE_INICIAL, medida.anchoMm, medida.altoMm)
    : 0;

  // La hoja de la vista previa: el diseño repetido hasta llenarla.
  const diseno: DisenoEditor | null =
    subido && medida && porHoja > 0
      ? {
          id: "cantidad",
          publicId: subido.publicId,
          publicIdOriginal: subido.publicIdOriginal,
          urlLocal: subido.url,
          variantes: { [claveVariante(subido.sinFondo, false)]: subido.url },
          sinFondo: subido.sinFondo,
          sinMargenes: false,
          bordeMm,
          bordeNivel: NIVEL_BORDE_INICIAL,
          bordeColor: COLOR_BORDE_INICIAL,
          proporcion: subido.proporcion,
          anchoMm: medida.anchoMm,
          altoMm: medida.altoMm,
          copias: porHoja,
          anchoPx: subido.anchoPx,
          altoPx: subido.altoPx,
          enPliego: true,
          estado: "listo",
          aviso: null,
        }
      : null;

  const colocadas = useMemo(() => {
    if (!diseno) return [];
    return empaquetar(
      [
        {
          id: diseno.id,
          anchoMm: diseno.anchoMm,
          altoMm: diseno.altoMm,
          copias: diseno.copias,
        },
      ],
      {
        anchoHojaMm: AREA_UTIL.anchoMm,
        altoHojaMm: AREA_UTIL.altoMm,
        separacionMm: SEPARACION_MM,
      },
    ).colocadas;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diseno?.anchoMm, diseno?.altoMm, diseno?.copias]);

  const precioHojaCents = acabado
    ? precioDeHoja(
        porHoja,
        acabado.precio.consumibles,
        acabado.precio.taller,
        acabado.precio.venta,
      ).precioCents
    : 0;

  const precioCents =
    acabado && hojas
      ? precioPliegoCents({
          preciosPorHojaCents: [precioHojaCents],
          copiasCompletas: hojas,
          volumen: acabado.precio.volumen,
        })
      : 0;

  const unidades = hojas ? hojas * porHoja : 0;

  function alElegirArchivos(archivos: FileList | null) {
    const archivo = archivos?.[0];
    if (!archivo) return;
    setError(null);
    setAviso(null);

    if (!FORMATOS_ACEPTADOS.includes(archivo.type as (typeof FORMATOS_ACEPTADOS)[number])) {
      setError(t.soloFormatos);
      return;
    }
    if (archivo.size > TAMANO_MAXIMO_BYTES) {
      setError(t.pesaDemasiado(archivo.name));
      return;
    }

    void subir(archivo);
  }

  async function subir(archivo: File) {
    setFase("subiendo");
    setSubido(null);
    setHojas(null);

    const formulario = new FormData();
    formulario.append("archivo", archivo);
    const subida = await subirDiseno(formulario);

    if (!subida.ok) {
      setError(subida.error);
      setFase("quieto");
      return;
    }

    const base: Subido = {
      publicId: subida.publicId,
      publicIdOriginal: null,
      url: subida.url,
      anchoPx: subida.anchoPx,
      altoPx: subida.altoPx,
      proporcion: subida.anchoPx / Math.max(1, subida.altoPx),
      sinFondo: false,
    };
    setSubido(base);
    if (!tamanoMm && tamanosMm.length > 0) setTamanoMm(tamanoMm ?? tamanosMm[0]);

    // El recorte va después de enseñar la imagen: así el cliente ve algo
    // enseguida y el fondo desaparece en cuanto Cloudinary contesta.
    setFase("fondo");
    const limpio = await quitarFondoLimpio(subida.publicId, false);
    if (limpio.ok) {
      setSubido({
        ...base,
        publicId: limpio.nuevo?.publicId ?? base.publicId,
        publicIdOriginal: limpio.nuevo ? base.publicId : null,
        anchoPx: limpio.nuevo?.anchoPx ?? base.anchoPx,
        altoPx: limpio.nuevo?.altoPx ?? base.altoPx,
        url: limpio.url,
        sinFondo: true,
      });
    } else {
      setAviso(t.fondoNoVa);
    }
    setFase("quieto");
  }

  function guardar() {
    if (!subido || !medida || !acabado || !hojas || porHoja < 1) return;
    setError(null);

    iniciarGuardado(async () => {
      const respuesta = await anadirAlPedido({
        acabadoId: acabado.id,
        copiasCompletas: hojas,
        disenos: [
          {
            publicId: subido.publicId,
            publicIdOriginal: subido.publicIdOriginal,
            sinFondo: subido.sinFondo,
            sinMargenes: false,
            bordeMm,
            bordeColor: COLOR_BORDE_INICIAL,
            anchoPx: subido.anchoPx,
            altoPx: subido.altoPx,
            anchoMm: medida.anchoMm,
            altoMm: medida.altoMm,
            copias: porHoja,
          },
        ],
      });
      if (respuesta && !respuesta.ok) setError(respuesta.error);
    });
  }

  const trabajando = fase !== "quieto";
  const listo = Boolean(subido && medida && acabado && hojas && porHoja > 0);

  return (
    <div className={styles.pagina}>
      <header className={styles.cabecera}>
        <h1>{t.titulo}</h1>
        <p className={styles.entradilla}>{t.entradilla}</p>
      </header>

      <div className={styles.caja}>
        <div className={styles.pasos}>
          {/* 1 · El diseño */}
          <section className={styles.paso}>
            <h2 className={styles.pasoTitulo}>
              <span className={styles.numero}>1</span>
              {t.paso1}
            </h2>
            <input
              ref={inputArchivo}
              id="subir-cantidad"
              type="file"
              accept={FORMATOS_ACEPTADOS.join(",")}
              className={styles.inputArchivo}
              onChange={(evento) => alElegirArchivos(evento.target.files)}
            />
            {subido ? (
              <div className={styles.disenoPuesto}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={subido.url} alt="" className={styles.miniatura} />
                <button
                  type="button"
                  className="boton--secundario"
                  onClick={() => inputArchivo.current?.click()}
                  disabled={trabajando}
                >
                  {t.cambiar}
                </button>
              </div>
            ) : (
              <>
                <label htmlFor="subir-cantidad" className={`boton ${styles.botonSubir}`}>
                  {t.subir}
                </label>
                <p className={styles.ayuda}>{t.formatos}</p>
              </>
            )}
            {trabajando && (
              <p className={styles.trabajando} role="status">
                {fase === "subiendo" ? t.subiendo : t.quitandoFondo}
              </p>
            )}
            {aviso && <p className={styles.aviso}>{aviso}</p>}
          </section>

          {/* 2 · El tamaño */}
          <section className={styles.paso}>
            <h2 className={styles.pasoTitulo}>
              <span className={styles.numero}>2</span>
              {t.paso2}
            </h2>
            {subido ? (
              <>
                <ul className={styles.opciones}>
                {tamanosMm.map((mm) => {
                  const eje = subido.proporcion >= 1 ? "ancho" : "alto";
                  const lados = ladosDesde(mm, eje, subido.proporcion);
                  const piezas = piezasPorHojaDe(lados.anchoMm, lados.altoMm);
                  return (
                    <li key={mm}>
                      <button
                        type="button"
                        className={`${styles.opcion} ${tamanoMm === mm ? styles.elegida : ""}`}
                        aria-pressed={tamanoMm === mm}
                        disabled={piezas < 1}
                        onClick={() => {
                          setTamanoMm(mm);
                          setHojas(null);
                        }}
                      >
                        <span className={styles.opcionDato}>{mm / 10} cm</span>
                        <span className={styles.opcionPie}>
                          {piezas > 0 ? t.porHoja(piezas) : t.noCabe}
                        </span>
                      </button>
                    </li>
                  );
                })}
                </ul>
                <label className={styles.campo}>
                  <span className={styles.campoRotulo}>{t.otroTamano}</span>
                  <span className={styles.campoCaja}>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={limites.min / 10}
                      max={limites.max / 10}
                      step="0.5"
                      value={tamanoEscrito}
                      onChange={(evento) => ponerTamanoEscrito(evento.target.value)}
                      className={styles.campoInput}
                    />
                    <span className={styles.campoUnidad}>{t.cm}</span>
                  </span>
                  <span className={styles.campoAyuda}>
                    {t.entre(String(limites.min / 10), String(limites.max / 10))}
                    {tamanoMm !== null && porHoja > 0 ? ` · ${t.porHoja(porHoja)}` : ""}
                  </span>
                </label>
              </>
            ) : (
              <p className={styles.ayuda}>{t.primeroElDiseno}</p>
            )}
          </section>

          {/* 3 · Cuántos */}
          <section className={styles.paso}>
            <h2 className={styles.pasoTitulo}>
              <span className={styles.numero}>3</span>
              {t.paso3}
            </h2>
            <ul className={styles.opciones} aria-disabled={opciones.length === 0}>
              {opciones.map((opcion) => (
                <li key={opcion.hojas}>
                  <button
                    type="button"
                    className={`${styles.opcion} ${hojas === opcion.hojas ? styles.elegida : ""}`}
                    aria-pressed={hojas === opcion.hojas}
                    onClick={() => {
                      setHojas(opcion.hojas);
                      setUnidadesEscritas("");
                    }}
                  >
                    <span className={styles.opcionDato}>{t.unidades(opcion.unidades)}</span>
                    <span className={styles.opcionPie}>{t.hojas(opcion.hojas)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {porHoja > 0 && (
              <label className={styles.campo}>
                <span className={styles.campoRotulo}>{t.otraCantidad}</span>
                <span className={styles.campoCaja}>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={unidadesEscritas}
                    onChange={(evento) => ponerUnidadesEscritas(evento.target.value)}
                    className={styles.campoInput}
                  />
                  <span className={styles.campoUnidad}>{t.uds}</span>
                </span>
                {unidadesEscritas !== "" && hojas !== null && (
                  <span className={styles.campoAyuda}>
                    {t.redondeado(hojas * porHoja, hojas)}
                  </span>
                )}
              </label>
            )}
          </section>

          {/* 4 · El material */}
          <section className={styles.paso}>
            <h2 className={styles.pasoTitulo}>
              <span className={styles.numero}>4</span>
              {t.paso4}
            </h2>
            <ul className={styles.materiales}>
              {acabados.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className={`${styles.material} ${acabadoId === a.id ? styles.elegida : ""}`}
                    aria-pressed={acabadoId === a.id}
                    onClick={() => setAcabadoId(a.id)}
                  >
                    {a.nombre}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className={styles.hoja}>
          <p className={styles.hojaTitulo}>{t.vistaPrevia}</p>
          <SheetPreview
            disenos={diseno ? [diseno] : []}
            colocadas={colocadas}
            fondoCuadros={false}
            cotas={false}
            sinLlenado
            onArchivos={subido ? undefined : alElegirArchivos}
          />
        </div>
      </div>

      <div className={styles.barra}>
        <div className={styles.importe}>
          {listo ? (
            <>
              <span className={styles.total}>
                <span className={styles.totalRotulo}>{t.total}</span>
                <strong className="dato">{formatearEuros(precioCents)}</strong>
              </span>
              <span className={styles.porUnidad}>
                {t.porUnidad(formatearEuros(Math.round(precioCents / Math.max(1, unidades))))}
              </span>
            </>
          ) : (
            <span className={styles.ayuda}>
              {subido && hojas ? t.eligeMaterial : t.primeroElDiseno}
            </span>
          )}
        </div>
        <button
          type="button"
          className="boton"
          onClick={guardar}
          disabled={!listo || guardando || trabajando}
        >
          {guardando ? t.guardando : t.anadir}
        </button>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <p className={styles.otra}>
        {t.aMedida} <Link href="/editor">{t.aMedidaEnlace}</Link>
      </p>
    </div>
  );
}
