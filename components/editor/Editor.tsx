"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import styles from "./Editor.module.css";
import { DesignList, type DisenoEditor } from "./DesignList";
import { SheetPreview } from "./SheetPreview";
import { empaquetar, HOJA_A3, SEPARACION_MM } from "@/lib/packing";
import { precioPliegoCents } from "@/lib/pricing";
import { formatearEuros } from "@/lib/money";
import { recortarDiseno, subirDiseno } from "@/app/editor/actions";
import { FORMATOS_ACEPTADOS, TAMANO_MAXIMO_BYTES } from "@/lib/images/upload";

const TAMANO_INICIAL_MM = 40;

type Props = {
  acabado: { id: string; nombre: string; precioPorCopiaCents: number };
};

export function Editor({ acabado }: Props) {
  const [disenos, setDisenos] = useState<DisenoEditor[]>([]);
  const [copiasCompletas, setCopiasCompletas] = useState(1);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [subiendo, iniciarSubida] = useTransition();
  const inputArchivo = useRef<HTMLInputElement>(null);

  // FR-009: el acomodo se recalcula en cuanto cambia cualquier diseño.
  // `empaquetar` es una función pura, así que corre aquí mismo sin ir al
  // servidor — el recálculo es instantáneo mientras se arrastra un control.
  const acomodo = useMemo(
    () =>
      empaquetar(
        disenos.map((d) => ({
          id: d.id,
          anchoMm: d.anchoMm,
          altoMm: d.altoMm,
          copias: d.copias,
        })),
        {
          anchoHojaMm: HOJA_A3.anchoMm,
          altoHojaMm: HOJA_A3.altoMm,
          separacionMm: SEPARACION_MM,
        },
      ),
    [disenos],
  );

  // Precio orientativo con las mismas funciones puras que usa el servidor.
  // El importe que se cobra lo recalcula siempre el servidor (principio IV).
  const precioCents = precioPliegoCents({
    precioPorCopiaCents: acabado.precioPorCopiaCents,
    copiasColocadas: acomodo.colocadas.length,
    copiasCompletas,
  });

  function alElegirArchivos(archivos: FileList | null) {
    if (!archivos?.length) return;
    setErrorGeneral(null);

    for (const archivo of Array.from(archivos)) {
      if (!FORMATOS_ACEPTADOS.includes(archivo.type as (typeof FORMATOS_ACEPTADOS)[number])) {
        setErrorGeneral("Solo admitimos imágenes JPG, PNG o WEBP.");
        continue;
      }
      if (archivo.size > TAMANO_MAXIMO_BYTES) {
        setErrorGeneral(`"${archivo.name}" supera los 20 MB.`);
        continue;
      }

      const idLocal = crypto.randomUUID();
      setDisenos((previos) => [
        ...previos,
        {
          id: idLocal,
          publicId: "",
          urlOriginal: URL.createObjectURL(archivo),
          urlSinFondo: null,
          sinFondo: false,
          anchoMm: TAMANO_INICIAL_MM,
          altoMm: TAMANO_INICIAL_MM,
          copias: 6,
          estado: "subiendo",
          aviso: null,
        },
      ]);

      const formulario = new FormData();
      formulario.append("archivo", archivo);

      iniciarSubida(async () => {
        const respuesta = await subirDiseno(formulario);
        setDisenos((previos) =>
          previos.flatMap((d) => {
            if (d.id !== idLocal) return [d];
            if (!respuesta.ok) {
              setErrorGeneral(respuesta.error);
              return [];
            }
            return [
              {
                ...d,
                publicId: respuesta.publicId,
                urlOriginal: respuesta.urlOriginal,
                estado: "listo" as const,
              },
            ];
          }),
        );
      });
    }

    if (inputArchivo.current) inputArchivo.current.value = "";
  }

  // FR-002: nunca automático — esto solo corre si el cliente pulsa el botón.
  function alQuitarFondo(id: string) {
    const diseno = disenos.find((d) => d.id === id);
    if (!diseno?.publicId) return;

    actualizar(id, { estado: "recortando", aviso: null });

    iniciarSubida(async () => {
      const respuesta = await recortarDiseno(diseno.publicId);
      // FR-003: si falla, se sigue con la imagen original y se avisa.
      actualizar(
        id,
        respuesta.ok
          ? { urlSinFondo: respuesta.urlSinFondo, sinFondo: true, estado: "listo", aviso: null }
          : { estado: "listo", aviso: respuesta.error },
      );
    });
  }

  function actualizar(id: string, cambios: Partial<DisenoEditor>) {
    setDisenos((previos) => previos.map((d) => (d.id === id ? { ...d, ...cambios } : d)));
  }

  function eliminar(id: string) {
    setDisenos((previos) => previos.filter((d) => d.id !== id));
  }

  const sinSitio = acomodo.sinColocar.length > 0;

  return (
    <div className={styles.editor}>
      <section className={styles.panel} aria-label="Tus diseños">
        <header className={styles.cabecera}>
          <h2 className={styles.tituloPanel}>Tus diseños</h2>
          <span className={`dato ${styles.acabado}`}>{acabado.nombre}</span>
        </header>

        <div className={styles.cuerpo}>
          <input
            ref={inputArchivo}
            type="file"
            accept={FORMATOS_ACEPTADOS.join(",")}
            multiple
            className={styles.inputOculto}
            id="subir-diseno"
            onChange={(e) => alElegirArchivos(e.target.files)}
          />
          <label htmlFor="subir-diseno" className={`boton boton--secundario ${styles.subir}`}>
            {disenos.length === 0 ? "Subir imágenes" : "Añadir otra imagen"}
          </label>

          {errorGeneral && <p className={styles.error}>{errorGeneral}</p>}

          <DesignList
            disenos={disenos}
            onCambiar={actualizar}
            onQuitarFondo={alQuitarFondo}
            onEliminar={eliminar}
          />
        </div>
      </section>

      <section className={styles.panel} aria-label="Vista previa del pliego">
        <header className={styles.cabecera}>
          <h2 className={styles.tituloPanel}>Tu pliego A3</h2>
          <span className={`dato ${styles.acabado}`}>
            {acomodo.colocadas.length} piezas
          </span>
        </header>

        <div className={styles.cuerpo}>
          <SheetPreview disenos={disenos} colocadas={acomodo.colocadas} />

          {sinSitio && (
            <p className={styles.aviso}>
              No cabe todo lo que has pedido: se han colocado{" "}
              <span className="dato">{acomodo.colocadas.length}</span> piezas. Reduce
              el tamaño o las copias, o añade otro pliego al pedido.
            </p>
          )}

          <div className={styles.resumen}>
            <label className={styles.copiasHoja}>
              Copias de esta hoja
              <input
                type="number"
                min={1}
                max={99}
                value={copiasCompletas}
                onChange={(e) =>
                  setCopiasCompletas(Math.max(1, Math.min(99, Number(e.target.value) || 1)))
                }
                className={`dato ${styles.inputNumero}`}
              />
            </label>

            <p className={styles.total}>
              <span className={styles.totalEtiqueta}>Total</span>
              <span className={`dato ${styles.totalImporte}`}>
                {formatearEuros(precioCents)}
              </span>
            </p>
          </div>

          <button
            type="button"
            className="boton"
            disabled={acomodo.colocadas.length === 0 || subiendo}
          >
            Añadir al pedido
          </button>
        </div>
      </section>
    </div>
  );
}
