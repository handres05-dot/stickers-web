import type { MetadataRoute } from "next";
import { tiendaAbierta } from "@/lib/puerta";

/**
 * Lo que se les dice a los buscadores.
 *
 * Mientras la tienda no pueda vender —sin alta, sin datos fiscales en el
 * aviso legal y con Stripe en pruebas— se les pide que no entren en nada.
 * Se puede quitar la contraseña para poder enseñarla sin que por eso
 * aparezca en Google: son dos decisiones distintas.
 *
 * El día que abra, basta con poner `TIENDA_ABIERTA=si`.
 */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (!tiendaAbierta()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  // Abierta: el catálogo sí, el panel y las direcciones internas no.
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/pago"] },
  };
}
