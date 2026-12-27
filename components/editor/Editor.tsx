"use client";

import { useIdioma } from "@/components/idioma/ProveedorIdioma";
import { TEXTOS_EDITOR } from "./textos";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import styles from "./Editor.module.css";
import { DesignList } from "./DesignList";
import { Workbench } from "./Workbench";
import { Retoque } from "./Retoque";
import { SheetPreview } from "./SheetPreview";
import { TarjetaSubir } from "./HojaVacia";
import { Cartel, type Elegido } from "./Cartel";
import type { DisenoEditor } from "./diseno";
import { empaquetarEnHojas, AREA_UTIL, SEPARACION_MM } from "@/lib/packing";
import {
  precioDeHoja,
  precioPliegoCents,
  type ConfiguracionDePrecio,
} from "@/lib/pricing";
import { formatearEuros } from "@/lib/money";
import {
  anadirAlPedido,
  generarVista,
  subirDiseno,
  subirRecorte,
  quitarFondoLimpio,
  subirRetoque,
} from "@/app/editor/actions";
import {
  precargarQuitafondos,
  quitarFondoLocal,
  type RecorteLocal,
} from "@/lib/fondo";
import { yaSinFondo } from "@/lib/images/urls";
import { COLOR_BORDE_INICIAL } from "@/lib/piezas/limites";
import {
  NIVEL_BORDE_INICIAL,
  bordeParaNivel,
  claveVariante,
  encajarMedida,
  urlVisible,
} from "./diseno";
import { FORMATOS_ACEPTADOS, TAMANO_MAXIMO_BYTES } from "@/lib/images/upload";
import { IconoCotas, IconoCuadros } from "./iconos";
import { ControlPasos } from "./ControlPasos";
import { MAX_COPIAS_COMPLETAS } from "@/lib/piezas/limites";

const TAMANO_INICIAL_MM = 40;

/**
 * El borde blanco va puesto desde el primer momento (Julio, 17-12-2026).
 *
 * Es lo que hace el resto del sector —Sticker Mule prueba todo con 2,5 mm
 * y StickerApp exige 2 mm de margen— y por dos motivos que aquí valen
 * igual: tapa los defectos de un recorte automático que no salió fino, y
 * deja sitio a la tolerancia de la cuchilla, que es de unas décimas. Un
 * sticker sin borde es un sticker en el que cualquier desvío del plóter se
 * ve. Quien no lo quiera lo quita en la barra de herramientas.
 */
const BORDE_INICIAL_MM = bordeParaNivel(
  NIVEL_BORDE_INICIAL,
  TAMANO_INICIAL_MM,
  TAMANO_INICIAL_MM,
);

export type AcabadoEditor = { id: string; nombre: string; precio: ConfiguracionDePrecio };

type Props = {
  /** Materiales activos, en el orden del catálogo (SDD §4, paso 3). */
  acabados: AcabadoEditor[];
  /** Material ya elegido al entrar, si lo hay. Si no, se elige después. */
  acabadoInicialId: string | null;
  /** Pliego que ya estaba en el pedido y se está editando (FR-013). */
  pliego?: { id: string; copiasCompletas: number; disenos: DisenoEditor[] } | null;
};

export function Editor({ acabados, acabadoInicialId, pliego }: Props) {
  const t = TEXTOS_EDITOR[useIdioma()];
  // Imagen primero, material después (SDD §4). Mientras no haya material
  // no hay precio ni se puede añadir al pedido.
  const [acabadoId, setAcabadoId] = useState<string | null>(acabadoInicialId);
  const acabado = acabados.find((a) => a.id === acabadoId) ?? null;
  const [disenos, setDisenos] = useState<DisenoEditor[]>(pliego?.disenos ?? []);
  // Lo último que ha elegido el cliente, para el cartel que lo confirma.
  const [elegido, setElegido] = useState<Elegido>(null);
  const avisar = (texto: string, destacado: string) =>
    setElegido((antes) => ({ texto, destacado, clave: (antes?.clave ?? 0) + 1 }));
  // FR-034: qué diseño está abierto en la mesa de trabajo.
  const [editandoId, setEditandoId] = useState<string | null>(null);
  // FR-031: la goma ocupa la mesa entera mientras se usa. Borrar con
  // precisión en un hueco pequeño no se puede.
  const [retocando, setRetocando] = useState(false);
  const [copiasCompletas, setCopiasCompletas] = useState(pliego?.copiasCompletas ?? 1);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  // Ayudas de vista (FR-032, FR-033): cambian lo que se ve, no lo que se
  // imprime. Por eso viven aquí y no en las herramientas de cada diseño.
  const [fondoCuadros, setFondoCuadros] = useState(false);
  const [cotas, setCotas] = useState(false);
  const [subiendo, iniciarSubida] = useTransition();
  const [guardando, iniciarGuardado] = useTransition();
  const inputArchivo = useRef<HTMLInputElement>(null);
  // Recortes que la IA del navegador empieza a hacer en cuanto se sube
  // cada imagen, por diseño. Cuando el cliente pulsa "Quitar fondo" el
  // trabajo casi siempre está hecho (SDD §4: menos de 3 s).
  const recortesLocales = useRef(new Map<string, Promise<RecorteLocal | null>>());

  // El modelo se descarga y se prepara al abrir el editor, sin esperar a
  // que nadie lo pida. Si el equipo no puede, no pasa nada: el recorte lo
  // hace el servidor como siempre.
  useEffect(() => {
    const empezar = () => void precargarQuitafondos();
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(empezar, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(empezar, 1000);
    return () => clearTimeout(id);
  }, []);

  const editando = disenos.find((d) => d.id === editandoId) ?? null;
  const enPliego = useMemo(() => disenos.filter((d) => d.enPliego), [disenos]);

  // FR-009: el acomodo se recalcula en cuanto cambia cualquier diseño.
  // `empaquetar` es una función pura, así que corre aquí mismo sin ir al
  // servidor — el recálculo es instantáneo mientras se arrastra un control.
  const acomodo = useMemo(
    () =>
      empaquetarEnHojas(
        enPliego.map((d) => ({
          id: d.id,
          anchoMm: d.anchoMm,
          altoMm: d.altoMm,
          copias: d.copias,
        })),
        {
          anchoHojaMm: AREA_UTIL.anchoMm,
          altoHojaMm: AREA_UTIL.altoMm,
          separacionMm: SEPARACION_MM,
        },
      ),
    [enPliego],
  );

  const todasLasPiezas = useMemo(
    () => acomodo.hojas.flatMap((hoja) => hoja.colocadas),
    [acomodo],
  );

  // Cuántas copias entraron de cada diseño: es lo que se cobra, y puede
  // ser menos de lo pedido si no cabe (FR-015).
  const colocadasPorDiseno = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const pieza of todasLasPiezas) {
      cuenta.set(pieza.id, (cuenta.get(pieza.id) ?? 0) + 1);
    }
    return cuenta;
  }, [todasLasPiezas]);

  // Precio orientativo con las mismas funciones puras que usa el servidor.
  // El importe que se cobra lo recalcula siempre el servidor (principio IV).
  // FR-015: cada hoja se cobra por lo que de verdad lleva. Lo que la encarece
  // es el trabajo de retirar los sobrantes, que sube con cada pieza.
  const preciosPorHojaCents = acabado
    ? acomodo.hojas.map(
        (hoja) =>
          precioDeHoja(
            hoja.colocadas.length,
            acabado.precio.consumibles,
            acabado.precio.taller,
            acabado.precio.venta,
          ).precioCents,
      )
    : [];

  const precioJuegoCents = preciosPorHojaCents.reduce((total, p) => total + p, 0);
  const precioCents = precioPliegoCents({
    preciosPorHojaCents,
    copiasCompletas,
    volumen: acabado?.precio.volumen,
  });

  function alElegirArchivos(archivos: FileList | null) {
    if (!archivos?.length) return;
    setErrorGeneral(null);

    // Se sube de una en una: la mesa de trabajo enseña un diseño cada vez.
    const archivo = archivos[0];

    if (!FORMATOS_ACEPTADOS.includes(archivo.type as (typeof FORMATOS_ACEPTADOS)[number])) {
      setErrorGeneral(t.formatos);
      return;
    }
    if (archivo.size > TAMANO_MAXIMO_BYTES) {
      setErrorGeneral(t.pesaDemasiado(archivo.name));
      return;
    }

    const idLocal = crypto.randomUUID();
    setDisenos((previos) => [
      ...previos,
      {
        id: idLocal,
        publicId: "",
        publicIdOriginal: null,
        urlLocal: URL.createObjectURL(archivo),
        variantes: {},
        sinFondo: false,
        sinMargenes: false,
        bordeMm: BORDE_INICIAL_MM,
        bordeNivel: NIVEL_BORDE_INICIAL,
        bordeColor: COLOR_BORDE_INICIAL,
        proporcion: 1,
        anchoMm: TAMANO_INICIAL_MM,
        altoMm: TAMANO_INICIAL_MM,
        copias: 6,
        anchoPx: 0,
        altoPx: 0,
        enPliego: false,
        estado: "subiendo",
        aviso: null,
      },
    ]);
    // Se abre en grande desde el primer momento (FR-034), sin esperar a
    // que termine de subir: el cliente ya ve su imagen.
    setEditandoId(idLocal);
    recortesLocales.current.set(idLocal, quitarFondoLocal(archivo));

    const formulario = new FormData();
    formulario.append("archivo", archivo);

    iniciarSubida(async () => {
      const respuesta = await subirDiseno(formulario);
      setDisenos((previos) =>
        previos.flatMap((d) => {
          if (d.id !== idLocal) return [d];
          if (!respuesta.ok) {
            setErrorGeneral(respuesta.error);
            setEditandoId(null);
            soltarUrlLocal(d.urlLocal);
            return [];
          }
          return [
            {
              ...d,
              publicId: respuesta.publicId,
              anchoPx: respuesta.anchoPx,
              altoPx: respuesta.altoPx,
              variantes: { [claveVariante(false, false)]: respuesta.url },
              estado: "listo" as const,
            },
          ];
        }),
      );
    });

    if (inputArchivo.current) inputArchivo.current.value = "";
  }

  /**
   * Aplica o quita una herramienta que cambia la imagen (FR-002, FR-037).
   * Si esa combinación ya se generó antes, se usa la guardada y no se
   * vuelve a pedir: generar cuesta cuota de Cloudinary.
   */
  function cambiarHerramienta(
    id: string,
    cambio: { sinFondo?: boolean; sinMargenes?: boolean },
  ) {
    const diseno = disenos.find((d) => d.id === id);
    if (!diseno?.publicId) return;

    const sinFondo = cambio.sinFondo ?? diseno.sinFondo;
    const sinMargenes = cambio.sinMargenes ?? diseno.sinMargenes;
    const clave = claveVariante(sinFondo, sinMargenes);

    if (diseno.variantes[clave]) {
      actualizar(id, { sinFondo, sinMargenes, aviso: null });
      return;
    }

    // Quitar el fondo con el recorte que ya hizo el navegador. Solo sobre
    // la imagen tal como se subió: si el cliente la retocó a mano, el
    // recorte local es de otra imagen y toca el del servidor.
    const recorteLocal = recortesLocales.current.get(id);
    if (sinFondo && !diseno.sinFondo && !diseno.publicIdOriginal && recorteLocal) {
      actualizar(id, { estado: "procesando", aviso: null });
      iniciarSubida(async () => {
        if (await usarRecorteLocal(diseno, recorteLocal, sinMargenes)) return;
        await generarEnServidor(id, diseno.publicId, sinFondo, sinMargenes, clave);
      });
      return;
    }

    // Poner el fondo otra vez a un recorte del navegador es volver a la
    // imagen que subió el cliente.
    if (!sinFondo && yaSinFondo(diseno.publicId) && diseno.publicIdOriginal) {
      const original = diseno.publicIdOriginal;
      actualizar(id, { estado: "procesando", aviso: null });
      iniciarSubida(async () => {
        const respuesta = await generarVista(original, { sinFondo: false, sinMargenes });
        if (!respuesta.ok) {
          actualizar(id, { estado: "listo", aviso: respuesta.error });
          return;
        }
        actualizar(id, {
          publicId: original,
          publicIdOriginal: null,
          sinFondo: false,
          sinMargenes,
          variantes: { [clave]: respuesta.url },
          urlLocal: respuesta.url,
          estado: "listo",
          aviso: null,
        });
      });
      return;
    }

    actualizar(id, { estado: "procesando", aviso: null });
    iniciarSubida(() => generarEnServidor(id, diseno.publicId, sinFondo, sinMargenes, clave));
  }

  /**
   * Sube el recorte hecho en el navegador y lo pone en el diseño. Devuelve
   * false si no hay recorte o no se pudo subir: entonces se pide al
   * servidor, que es lo que se hacía siempre (FR-003).
   */
  async function usarRecorteLocal(
    diseno: DisenoEditor,
    recorte: Promise<RecorteLocal | null>,
    sinMargenes: boolean,
  ): Promise<boolean> {
    const hecho = await recorte;
    if (!hecho) return false;

    const formulario = new FormData();
    formulario.append("archivo", hecho.png);
    const subida = await subirRecorte(formulario);
    if (!subida.ok) return false;

    let url = subida.url;
    if (sinMargenes) {
      const vista = await generarVista(subida.publicId, { sinFondo: true, sinMargenes: true });
      if (!vista.ok) return false;
      url = vista.url;
    }

    actualizar(diseno.id, {
      publicId: subida.publicId,
      publicIdOriginal: diseno.publicId,
      sinFondo: true,
      sinMargenes,
      variantes: { [claveVariante(true, sinMargenes)]: url },
      anchoPx: subida.anchoPx,
      altoPx: subida.altoPx,
      estado: "listo",
      aviso: null,
    });
    return true;
  }

  /** Lo de siempre: Cloudinary aplica las herramientas a la imagen. */
  async function generarEnServidor(
    id: string,
    publicId: string,
    sinFondo: boolean,
    sinMargenes: boolean,
    clave: string,
  ) {
    // Quitar el fondo pasa además por la limpieza de restos sueltos: si la
    // IA dejó manchas, se borran y la imagen limpia pasa a ser la del
    // diseño (con la original guardada para volver).
    if (sinFondo && !yaSinFondo(publicId)) {
      const limpio = await quitarFondoLimpio(publicId, sinMargenes);
      if (!limpio.ok) {
        actualizar(id, { estado: "listo", aviso: limpio.error });
        return;
      }
      if (limpio.nuevo) {
        const nuevo = limpio.nuevo;
        setDisenos((previos) =>
          previos.map((d) =>
            d.id === id
              ? {
                  ...d,
                  publicId: nuevo.publicId,
                  publicIdOriginal: publicId,
                  sinFondo: true,
                  sinMargenes,
                  anchoPx: nuevo.anchoPx,
                  altoPx: nuevo.altoPx,
                  variantes: { [clave]: limpio.url },
                  estado: "listo" as const,
                  aviso: null,
                }
              : d,
          ),
        );
        return;
      }
      setDisenos((previos) =>
        previos.map((d) =>
          d.id === id
            ? {
                ...d,
                sinFondo,
                sinMargenes,
                estado: "listo" as const,
                aviso: null,
                variantes: { ...d.variantes, [clave]: limpio.url },
              }
            : d,
        ),
      );
      return;
    }

    const respuesta = await generarVista(publicId, { sinFondo, sinMargenes });

    // FR-003: si falla, se sigue con lo que ya había y se avisa.
    if (!respuesta.ok) {
      actualizar(id, { estado: "listo", aviso: respuesta.error });
      return;
    }

    setDisenos((previos) =>
      previos.map((d) =>
        d.id === id
          ? {
              ...d,
              sinFondo,
              sinMargenes,
              estado: "listo" as const,
              aviso: null,
              variantes: { ...d.variantes, [clave]: respuesta.url },
            }
          : d,
      ),
    );
  }

  function actualizar(id: string, cambios: Partial<DisenoEditor>) {
    setDisenos((previos) =>
      previos.map((d) => (d.id === id ? conBordeAlDia({ ...d, ...cambios }) : d)),
    );
  }

  /**
   * Guarda lo que el cliente ha borrado a mano (FR-031).
   *
   * El retoque sube como una imagen nueva, porque la goma trabaja sobre
   * píxeles y no sobre una transformación de Cloudinary. Lo borrado queda
   * cocido dentro, así que las dos herramientas automáticas se apagan: el
   * recorte y los márgenes ya están aplicados, y volver a pedírselos a
   * Cloudinary costaría cuota para no cambiar nada.
   *
   * El identificador de la imagen de partida se conserva —el primero, no
   * el del retoque anterior— para que "Original" lleve siempre a lo que
   * subió el cliente y no a un paso intermedio.
   */
  function guardarRetoque(diseno: DisenoEditor, png: File) {
    const original = diseno.publicIdOriginal ?? diseno.publicId;
    setErrorGeneral(null);

    const formulario = new FormData();
    formulario.append("archivo", png);

    iniciarSubida(async () => {
      const respuesta = await subirRetoque(formulario);
      if (!respuesta.ok) {
        setErrorGeneral(respuesta.error);
        return;
      }

      actualizar(diseno.id, {
        publicId: respuesta.publicId,
        publicIdOriginal: original,
        sinFondo: false,
        sinMargenes: false,
        variantes: { [claveVariante(false, false)]: respuesta.url },
        urlLocal: respuesta.url,
        anchoPx: respuesta.anchoPx,
        altoPx: respuesta.altoPx,
        estado: "listo",
        aviso: null,
      });
      setRetocando(false);
      // De vuelta arriba del todo: al aplicar desde el móvil la página
      // se quedaba donde estaba el botón, abajo, y la mesa de trabajo
      // con el quitafondos quedaba fuera de la vista (Julio, 14-12-2026).
      window.scrollTo({ top: 0 });
    });
  }

  /**
   * Devuelve el diseño a la imagen que subió el cliente (FR-031).
   *
   * Vuelve sin herramientas puestas: el recorte automático se puede
   * volver a dar con un toque, y dejarlo puesto obligaría a adivinar si lo
   * que se ve viene del original o del retoque que se acaba de tirar.
   */
  function volverAlOriginal(diseno: DisenoEditor) {
    const original = diseno.publicIdOriginal;
    if (!original) return;
    setErrorGeneral(null);

    iniciarSubida(async () => {
      const respuesta = await generarVista(original, {
        sinFondo: false,
        sinMargenes: false,
      });
      if (!respuesta.ok) {
        setErrorGeneral(respuesta.error);
        return;
      }

      actualizar(diseno.id, {
        publicId: original,
        publicIdOriginal: null,
        sinFondo: false,
        sinMargenes: false,
        variantes: { [claveVariante(false, false)]: respuesta.url },
        urlLocal: respuesta.url,
        estado: "listo",
        aviso: null,
      });
      setRetocando(false);
    });
  }

  /**
   * La pieza toma la forma del dibujo (FR-007). Se conserva el lado más
   * largo que el cliente ya había elegido y el otro se recalcula, así que
   * quitar el fondo o los márgenes reajusta la silueta sin cambiarle el
   * tamaño que había pedido.
   */
  function ajustarProporcion(id: string, proporcion: number) {
    if (!Number.isFinite(proporcion) || proporcion <= 0) return;

    setDisenos((previos) =>
      previos.map((d) => {
        if (d.id !== id || Math.abs(d.proporcion - proporcion) < 0.001) return d;

        // Si con la forma nueva el tamaño ya no cumple los límites (un
        // dibujo que al recortarse queda muy alargado), se lleva al más
        // cercano que sí los cumple.
        const lados = encajarMedida(Math.max(d.anchoMm, d.altoMm), proporcion);

        return conBordeAlDia({ ...d, proporcion, ...lados });
      }),
    );
  }

  function eliminar(id: string) {
    setDisenos((previos) =>
      previos.filter((d) => {
        if (d.id !== id) return true;
        soltarUrlLocal(d.urlLocal);
        return false;
      }),
    );
    setEditandoId(null);
  }

  const hayPliego = enPliego.length > 0;

  /**
   * Lleva al cliente hasta los materiales y los hace brillar un momento.
   *
   * Al volver de la mesa de trabajo, la página enseña la hoja arriba y los
   * materiales quedan fuera de la pantalla: nada decía que el siguiente
   * paso era elegir uno. Ahora la página baja sola hasta ellos.
   */
  const bloqueMaterial = useRef<HTMLFieldSetElement>(null);
  const [llamarMaterial, setLlamarMaterial] = useState(0);

  function irAlMaterial() {
    setLlamarMaterial((n) => n + 1);
  }

  useEffect(() => {
    if (!llamarMaterial) return;
    const bloque = bloqueMaterial.current;
    if (!bloque) return;
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // El material va al final, detrás de la hoja y la lista: se baja
    // hasta él (su scroll-margin deja libre la cabecera y la barra).
    bloque.scrollIntoView({ block: "start", behavior: sinMovimiento ? "auto" : "smooth" });
    const fin = setTimeout(() => setLlamarMaterial(0), 1800);
    return () => clearTimeout(fin);
  }, [llamarMaterial]);

  // Un diseño sin publicId es uno que todavía está subiendo: guardar ahora
  // dejaría el pedido con una imagen que no existe.
  const listoParaGuardar =
    todasLasPiezas.length > 0 && enPliego.every((d) => d.publicId !== "");

  /**
   * Manda el pliego al pedido y pasa al paso 2. El servidor vuelve a hacer
   * el acomodo y la cuenta: de aquí solo salen medidas y cantidades.
   */
  function anadir() {
    if (!acabado) {
      setErrorGeneral(t.eligeMaterialParaSeguir);
      return;
    }
    if (!listoParaGuardar) {
      setErrorGeneral(t.esperaSubida);
      return;
    }
    setErrorGeneral(null);

    iniciarGuardado(async () => {
      const respuesta = await anadirAlPedido({
        pliegoId: pliego?.id,
        acabadoId: acabado.id,
        copiasCompletas,
        disenos: enPliego.map((d) => ({
          publicId: d.publicId,
          publicIdOriginal: d.publicIdOriginal,
          sinFondo: d.sinFondo,
          sinMargenes: d.sinMargenes,
          bordeMm: d.bordeMm,
          bordeColor: d.bordeColor,
          anchoPx: d.anchoPx,
          altoPx: d.altoPx,
          anchoMm: d.anchoMm,
          altoMm: d.altoMm,
          copias: d.copias,
        })),
      });

      // Si todo fue bien, la acción redirige y esto no llega a ejecutarse.
      if (respuesta && !respuesta.ok) setErrorGeneral(respuesta.error);
    });
  }

  /*
   * Lo que el cliente puede hacer con la hoja empezada, en el orden en que
   * se hace: añadir imágenes, elegir el material y terminar. Un solo
   * recorrido con el estado de cada paso a la vista (hecho, ahora, después)
   * en vez de tres bloques de colores sueltos y dos botones que decían
   * casi lo mismo (Julio, 7-12-2026: «hazlo más intuitivo»).
   */
  const estadoMaterial = acabado ? "hecho" : "ahora";
  const estadoTerminar = acabado ? "ahora" : "despues";

  const botonPedido = (
    <button
      type="button"
      className={`boton ${styles.botonCompra}`}
      disabled={!listoParaGuardar || !acabado || subiendo || guardando}
      onClick={anadir}
    >
      {guardando ? t.guardando : pliego ? t.guardarCambios : t.anadirAlPedido}
    </button>
  );

  const recorrido = (
    <section className={styles.recorrido} aria-label={t.tuHoja}>
      <ol className={styles.pasos}>
        <li className={`${styles.paso} ${styles.pasoHecho}`}>
          <Marca estado="hecho" texto={t.hecho} />
          <div className={styles.pasoCuerpo}>
            <p className={styles.pasoCabeza}>
              <span className={styles.pasoTitulo}>{t.pasoImagenes}</span>
              <span className={`dato ${styles.pasoDato}`}>{t.imagenes(enPliego.length)}</span>
            </p>
            <label htmlFor="subir-diseno" className={`boton boton--secundario ${styles.anadir}`}>
              <IconoMas />
              {t.subirOtra}
            </label>
            <p className={styles.pasoAyuda}>{t.subirOtraAyuda}</p>
          </div>
        </li>

        <li className={`${styles.paso} ${acabado ? styles.pasoHecho : styles.pasoAhora}`}>
          <Marca estado={estadoMaterial} texto={acabado ? t.hecho : t.ahora} />
          <fieldset
            ref={bloqueMaterial}
            className={`${styles.pasoCuerpo} ${styles.materiales} ${
              llamarMaterial ? styles.materialesLlamada : ""
            }`}
          >
            <legend className={`${styles.pasoCabeza} ${styles.materialesTitulo}`}>
              <span className={styles.pasoTitulo}>{acabado ? t.material : t.ahoraMaterial}</span>
            </legend>
            <div className={styles.materialesOpciones}>
              {acabados.map((a) => (
                <label
                  key={a.id}
                  className={`${styles.materialOpcion} ${a.id === acabadoId ? styles.materialOpcionActiva : ""}`}
                >
                  <input
                    type="radio"
                    name="material"
                    value={a.id}
                    checked={a.id === acabadoId}
                    onChange={() => {
                      setAcabadoId(a.id);
                      setErrorGeneral(null);
                      avisar(t.carteles.material, a.nombre);
                    }}
                    className={styles.inputOculto}
                  />
                  <span>{a.nombre}</span>
                </label>
              ))}
            </div>
            <p className={styles.pasoAyuda}>{t.ayudaMaterial}</p>
          </fieldset>
        </li>

        {/* En móvil este paso es la barra fija de abajo: aquí se esconde
            para no repetir el total y el botón dos veces en la pantalla. */}
        <li
          className={`${styles.paso} ${styles.pasoFinal} ${
            acabado ? styles.pasoAhora : styles.pasoDespues
          }`}
        >
          <Marca estado={estadoTerminar} texto={acabado ? t.ahora : ""} />
          <div className={styles.pasoCuerpo}>
            <p className={styles.pasoCabeza}>
              <span className={styles.pasoTitulo}>{t.pasoTerminar}</span>
            </p>
            {acabado ? (
              <>
                <p className={styles.total}>
                  <span className={styles.totalEtiqueta}>{t.total}</span>
                  <span className={`dato ${styles.totalImporte}`}>{formatearEuros(precioCents)}</span>
                </p>
                {botonPedido}
              </>
            ) : (
              <p className={styles.pasoAyuda}>{t.terminarPendiente}</p>
            )}
          </div>
        </li>
      </ol>

      {errorGeneral && (
        <p className={styles.error} role="alert">
          {errorGeneral}
        </p>
      )}
    </section>
  );

  return (
    <>
      <Cartel elegido={elegido} />
      <div
      className={`${styles.editor} ${editando ? styles.editando : ""} ${
        !editando && !hayPliego ? styles.vacio : ""
      }`}
    >
      {/* Mesa de trabajo: cuando hay un diseño abierto, manda sobre todo lo
          demás. En móvil ocupa la pantalla entera. */}
      {editando && retocando && (
        <Retoque
          diseno={editando}
          url={urlVisible(editando)}
          guardando={subiendo}
          onGuardar={(png) => guardarRetoque(editando, png)}
          onVolverAlOriginal={() => volverAlOriginal(editando)}
          onCerrar={() => {
            setRetocando(false);
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {editando && !retocando && (
        <Workbench
          diseno={editando}
          esNuevo={!editando.enPliego}
          onCambiar={(cambios) => actualizar(editando.id, cambios)}
          onProporcion={(p) => ajustarProporcion(editando.id, p)}
          onHerramienta={(cambio) => cambiarHerramienta(editando.id, cambio)}
          onElegir={avisar}
          onRetocar={() => setRetocando(true)}
          onEliminar={() => eliminar(editando.id)}
          onListo={() => {
            actualizar(editando.id, { enPliego: true });
            avisar(
              t.carteles.enPliego,
              `${editando.copias} ${t.copia(editando.copias)} de ${editando.anchoMm} × ${editando.altoMm} mm`,
            );
            setEditandoId(null);
            // De vuelta arriba: la hoja con la imagen puesta y, encima,
            // "Añadir otra imagen". El material se elige al terminar.
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {!editando && (
        <>
          <section className={styles.panelPliego} aria-label={t.vistaPrevia}>
            {acomodo.hojas.length > 0 && (
            <div className={styles.hojas}>
              {acomodo.hojas.map((hoja, i) => (
                <SheetPreview
                  key={i}
                  disenos={enPliego}
                  colocadas={hoja.colocadas}
                  fondoCuadros={fondoCuadros}
                  cotas={cotas}
                  etiqueta={
                    acomodo.hojas.length > 1
                      ? t.hojaDe(i + 1, acomodo.hojas.length)
                      : undefined
                  }
                />
              ))}
            </div>
            )}

            {/* Hoja vacía: la hoja y, al lado (encima, en móvil), la
                tarjeta con lo que hay que hacer. Metida dentro de la hoja
                no le cabía en ordenador (Julio, 13-12-2026). */}
            {acomodo.hojas.length === 0 && (
              <div className={styles.vacioCaja}>
                <div className={styles.vacioTarjeta}>
                  <TarjetaSubir />
                </div>
                <div className={styles.vacioHoja}>
                  <SheetPreview
                    disenos={enPliego}
                    colocadas={[]}
                    fondoCuadros={fondoCuadros}
                    cotas={cotas}
                    onArchivos={alElegirArchivos}
                  />
                </div>
              </div>
            )}

            {/* Bajo la hoja, en una franja: lo que lleva puesto y las dos
                ayudas de vista. El material elegido ya no se repite aquí:
                lo dice el paso "Material", que es donde se cambia. Con la
                hoja vacía no se enseña nada: un "0 stickers" debajo de una
                hoja que se ve vacía no dice nada que no esté ya ahí. */}
            {hayPliego && (
            <div className={styles.bajoHoja}>
              <p className={styles.contador}>
                <span className={`dato ${styles.contadorNumero}`}>{todasLasPiezas.length}</span>
                <span>
                  {t.sticker(todasLasPiezas.length)}
                  {/* "en la hoja" sobra cuando solo hay una y se está
                      mirando: solo se dice cuando hay varias. */}
                  {acomodo.hojas.length > 1 && t.enHojas(acomodo.hojas.length)}
                </span>
              </p>

              {/* Mismo botón que las herramientas del diseño, en píldora. */}
              <div className={styles.vistas} role="group" aria-label={t.soloParaVer}>
                <button
                  type="button"
                  className={`herramienta ${fondoCuadros ? "herramienta--activa" : ""}`}
                  aria-pressed={fondoCuadros}
                  onClick={() => setFondoCuadros((v) => !v)}
                >
                  <IconoCuadros />
                  <span>{t.transparencia}</span>
                </button>
                <button
                  type="button"
                  className={`herramienta ${cotas ? "herramienta--activa" : ""}`}
                  aria-pressed={cotas}
                  onClick={() => setCotas((v) => !v)}
                >
                  <IconoCotas />
                  <span>{t.medidas}</span>
                </button>
              </div>
            </div>
            )}

            {/* FR-038: en vez de decirle que no cabe, se le dice qué se ha
                hecho — y que sigue siendo el mismo material. */}
            {acomodo.hojas.length > 1 && acabado && (
              <p className={styles.avisoHojas} role="status">
                {t.noCabia1}{" "}
                <span className="dato">{acomodo.hojas.length - 1}</span>{" "}
                {t.hojasMas(acomodo.hojas.length - 1)} {t.en}{" "}
                <strong>{acabado.nombre}</strong>
                {t.mismoAcabado}
              </p>
            )}

          </section>

          {/* El recorrido va detrás de la hoja: en móvil se ve primero
              cómo ha quedado y debajo qué queda por hacer. En ordenador la
              rejilla lo pone a la izquierda, a la altura de la hoja. */}
          {hayPliego && recorrido}

          {/* El detalle de cada imagen y "Repetir el pliego entero" van
              debajo de la hoja: describen lo que hay en ella. En ordenador
              así a la izquierda solo quedan los dos caminos para seguir,
              añadir otra imagen o elegir el material (Julio, 29-11-2026). */}
          {hayPliego && (
            <section className={styles.panelDetalle} aria-label={t.tusDisenos}>
              <div className={styles.bloqueImagenes}>
                <DesignList
                  disenos={enPliego}
                  colocadasPorDiseno={colocadasPorDiseno}
                  precioJuegoCents={precioJuegoCents}
                  stickersEnElJuego={todasLasPiezas.length}
                  acabado={acabado?.nombre ?? null}
                  onEditar={setEditandoId}
                />
              </div>

              <div className={styles.copiasHoja}>
                <ControlPasos
                  titulo={t.copiasPliego}
                  valor={copiasCompletas}
                  min={1}
                  max={MAX_COPIAS_COMPLETAS}
                  paso={1}
                  etiquetaMenos={t.menosCopiasPliego}
                  etiquetaMas={t.masCopiasPliego}
                  onCambiar={setCopiasCompletas}
                />
                <p className={styles.ayudaCopias}>
                  {t.ayudaCopiasPliego(copiasCompletas, todasLasPiezas.length * copiasCompletas)}
                </p>
              </div>
            </section>
          )}

          <input
            ref={inputArchivo}
            type="file"
            accept={FORMATOS_ACEPTADOS.join(",")}
            className={styles.inputOculto}
            id="subir-diseno"
            onChange={(e) => alElegirArchivos(e.target.files)}
          />
          {/* Con la hoja vacía, un error (formato, peso) sale bajo la hoja. */}
          {!hayPliego && errorGeneral && (
            <p className={styles.error} role="alert">
              {errorGeneral}
            </p>
          )}

          {/* Barra fija de móvil: el último paso siempre al alcance del
              pulgar. En ordenador no se pinta: vive dentro del recorrido.
              Sin material no se apaga: dice qué falta y lleva hasta ello. */}
          {hayPliego && (
            <div className={styles.barraCompra}>
              {acabado && (
                <p className={styles.total}>
                  <span className={styles.totalEtiqueta}>{t.total}</span>
                  <span className={`dato ${styles.totalImporte}`}>{formatearEuros(precioCents)}</span>
                </p>
              )}
              {acabado ? (
                botonPedido
              ) : (
                <button type="button" className={`boton ${styles.botonCompra}`} onClick={irAlMaterial}>
                  {t.elegirMaterial}
                </button>
              )}
            </div>
          )}
        </>
      )}
      </div>
    </>
  );
}

/**
 * El borde va en proporción a la pieza (FR-029): cada vez que cambian las
 * medidas o el nivel, los milímetros se vuelven a sacar de ahí.
 */
function conBordeAlDia(d: DisenoEditor): DisenoEditor {
  const bordeMm = d.bordeNivel === null ? 0 : bordeParaNivel(d.bordeNivel, d.anchoMm, d.altoMm);
  return bordeMm === d.bordeMm ? d : { ...d, bordeMm };
}

/**
 * La marca de cada paso: un círculo relleno con un visto si está hecho,
 * un aro con la luz si es el de ahora y un aro gris si viene después.
 */
/**
 * Suelta la dirección temporal de una imagen del disco del cliente.
 *
 * `URL.createObjectURL` deja el archivo entero retenido en memoria hasta
 * que se suelta o hasta que se cierra la pestaña: con unas cuantas fotos de
 * móvil son cientos de megas que no se devuelven solos.
 */
function soltarUrlLocal(url: string | null | undefined): void {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
}

function Marca({ estado, texto }: { estado: "hecho" | "ahora" | "despues"; texto: string }) {
  return (
    <span className={`${styles.marca} ${styles[`marca_${estado}`]}`}>
      {estado === "hecho" && (
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {texto && <span className={styles.soloLector}>{texto}</span>}
    </span>
  );
}

function IconoMas() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
