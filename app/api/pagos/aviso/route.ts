import { procesarAviso } from "@/lib/orders/pago";

/**
 * Por aquí entra el aviso de pago del proveedor (FR-020).
 *
 * Es el **único** camino por el que un pedido pasa a pagado. La vuelta del
 * navegador no sirve: esa dirección la puede escribir cualquiera, mientras
 * que este aviso viene firmado y la firma se comprueba antes de tocar nada
 * (constitución, principio V).
 *
 * El cuerpo se lee en crudo a propósito: la firma se calcula sobre los
 * bytes exactos que mandó el proveedor, y cualquier reinterpretación por el
 * camino la rompería.
 */
export const dynamic = "force-dynamic";

export async function POST(peticion: Request) {
  const cuerpo = await peticion.text();
  const firma =
    peticion.headers.get("stripe-signature") ?? peticion.headers.get("x-firma-pago");

  try {
    const resultado = await procesarAviso(cuerpo, firma);

    if (!resultado) {
      // Un aviso legítimo que no nos interesa: se acepta para que el
      // proveedor no lo reintente eternamente.
      return Response.json({ recibido: true, aplicado: false });
    }

    console.log(
      `[pago] ${resultado.codigo} confirmado${resultado.yaEstaba ? " (ya lo estaba)" : ""}`,
    );
    return Response.json({ recibido: true, aplicado: true });
  } catch (error) {
    if (esAvisoQueNoEncaja(error)) {
      // La firma era buena pero el pago no se puede encajar con ningún
      // pedido. Devolver 400 aquí hacía que el proveedor reintentara tres
      // días contra la pared y después se rindiera, dejando un cobro sin
      // rastro. Se acepta el aviso y queda el grito en el registro, que es
      // lo que hay que mirar cuando un cliente dice que pagó.
      console.error("[pago] AVISO SIN PEDIDO, revisar a mano:", error);
      return Response.json({ recibido: true, aplicado: false });
    }

    // Firma que no cuadra o aviso ilegible: se rechaza y no se toca ningún
    // pedido. Con 400 el proveedor no lo reintenta sin parar.
    console.error("[pago] aviso rechazado:", error);
    return new Response("Aviso de pago rechazado", { status: 400 });
  }
}

/** Un aviso firmado de verdad que no corresponde a ningún pedido nuestro. */
function esAvisoQueNoEncaja(error: unknown): boolean {
  return error instanceof Error && error.message.startsWith("No hay ningún pedido");
}
