/**
 * Quién vende: los datos que la ley (LSSI-CE art. 10, RGPD art. 13 y la ley
 * de consumidores) obliga a poner en el aviso legal, la privacidad y las
 * condiciones de venta.
 *
 * Van en variables de entorno y no en el código, porque todavía no existen:
 * julio aún no se ha dado de alta como autónomo. Mientras falte alguno, las
 * páginas legales lo dicen bien visible en vez de inventárselo.
 */

export type DatosDeEmpresa = {
  /** Nombre y apellidos del autónomo, o razón social si un día es sociedad. */
  titular: string | null;
  nif: string | null;
  /** Domicilio completo en una línea. */
  domicilio: string | null;
  email: string | null;
};

export type CampoDeEmpresa = keyof DatosDeEmpresa;

function leer(valor: string | undefined): string | null {
  const limpio = valor?.trim();
  return limpio ? limpio : null;
}

export function datosDeEmpresa(entorno: NodeJS.ProcessEnv = process.env): DatosDeEmpresa {
  return {
    titular: leer(entorno.EMPRESA_TITULAR),
    nif: leer(entorno.EMPRESA_NIF),
    domicilio: leer(entorno.EMPRESA_DOMICILIO),
    email: leer(entorno.NEXT_PUBLIC_CONTACTO_EMAIL),
  };
}

/** Los campos que faltan, en el orden en que salen en las páginas. */
export function camposQueFaltan(datos: DatosDeEmpresa): CampoDeEmpresa[] {
  return (["titular", "nif", "domicilio", "email"] as const).filter((campo) => datos[campo] === null);
}

/**
 * Quién más trata datos de los clientes por cuenta de la tienda (RGPD art.
 * 28). Si cambia un proveedor, se cambia aquí y la política de privacidad
 * se actualiza sola.
 */
export const PROVEEDORES = {
  es: [
    ["Google Cloud", "aloja la web, en servidores de Fráncfort (Alemania)"],
    ["Neon", "guarda los pedidos en su base de datos, también en Fráncfort"],
    ["Cloudinary", "guarda tus imágenes y, en el móvil, les quita el fondo"],
    ["Stripe", "cobra el pedido: los datos de tu tarjeta los recibe Stripe y no pasan por nosotros"],
    ["Resend", "manda los correos que te avisan del estado del pedido"],
    ["Correos", "recibe tu nombre, tu dirección y tu teléfono para entregarte el sobre"],
  ],
  ca: [
    ["Google Cloud", "allotja el web, en servidors de Frankfurt (Alemanya)"],
    ["Neon", "desa les comandes a la seva base de dades, també a Frankfurt"],
    ["Cloudinary", "desa les teves imatges i, al mòbil, els treu el fons"],
    ["Stripe", "cobra la comanda: les dades de la teva targeta les rep Stripe i no passen per nosaltres"],
    ["Resend", "envia els correus que t'avisen de l'estat de la comanda"],
    ["Correos", "rep el teu nom, la teva adreça i el teu telèfon per lliurar-te el sobre"],
  ],
} as const;
