import { notFound } from "next/navigation";
import { idiomaActual } from "@/lib/idioma/servidor";
import styles from "./page.module.css";
import { StepBar } from "@/components/StepBar";
import { EsperandoPago } from "@/components/pago/EsperandoPago";
import { db } from "@/lib/db";

export async function generateMetadata() {
  return {
    title:
      (await idiomaActual()) === "ca"
        ? "Confirmant el teu pagament — PliegoStickers"
        : "Confirmando tu pago — PliegoStickers",
  };
}

/**
 * La vuelta del proveedor de pago (FR-020, FR-021).
 *
 * Esta pantalla **no marca nada como pagado**: solo mira y espera. Haber
 * vuelto de la pasarela no demuestra que se haya cobrado —esta dirección la
 * puede escribir cualquiera—, así que el pedido cambia de estado únicamente
 * cuando llega el aviso firmado del proveedor.
 */
export const dynamic = "force-dynamic";

export default async function VueltaDelPago({
  searchParams,
}: {
  searchParams: Promise<{ pedido?: string; simulado?: string }>;
}) {
  const { pedido: codigo, simulado } = await searchParams;
  if (!codigo) notFound();

  const pedido = await db.pedido.findUnique({
    where: { codigo },
    select: { codigo: true, cobradoCents: true },
  });
  if (!pedido) notFound();

  const ajustes = await db.ajustes.findUnique({ where: { id: 1 } });

  return (
    <>
      <StepBar pasoActual={4} />

      <div className={`contenedor ${styles.pagina}`}>
        <EsperandoPago
          codigo={pedido.codigo}
          simulado={simulado ?? null}
          importeCents={pedido.cobradoCents}
          diasMin={ajustes?.diasProduccionMin ?? 1}
          diasMax={ajustes?.diasProduccionMax ?? 2}
        />
      </div>
    </>
  );
}
