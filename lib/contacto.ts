// FR-028: enlaces de contacto y redes sociales. Se configuran por variables
// de entorno; un valor vacío simplemente no muestra ese enlace.

export type EnlaceContacto = {
  nombre: string;
  url: string;
  externo: boolean;
};

export function enlacesDeContacto(): EnlaceContacto[] {
  const email = process.env.NEXT_PUBLIC_CONTACTO_EMAIL;
  const instagram = process.env.NEXT_PUBLIC_INSTAGRAM_URL;
  const tiktok = process.env.NEXT_PUBLIC_TIKTOK_URL;
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_URL;

  const enlaces: EnlaceContacto[] = [];

  if (email) enlaces.push({ nombre: "Email", url: `mailto:${email}`, externo: false });
  if (whatsapp) enlaces.push({ nombre: "WhatsApp", url: whatsapp, externo: true });
  if (instagram) enlaces.push({ nombre: "Instagram", url: instagram, externo: true });
  if (tiktok) enlaces.push({ nombre: "TikTok", url: tiktok, externo: true });

  return enlaces;
}
