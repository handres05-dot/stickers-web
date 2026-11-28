import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";
// Capa de aspecto. No toca el funcionamiento: quitando esta linea,
// la tienda vuelve exactamente a como estaba.
import "./piel-cuaderno.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ProveedorIdioma } from "@/components/idioma/ProveedorIdioma";
import { idiomaActual } from "@/lib/idioma/servidor";

// identidad-visual.md v2: una sola familia para todo. Menos peso en móvil,
// que es desde donde compra el cliente.
const principal = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-principal",
});

const METADATOS = {
  es: {
    title: "Visual — stickers personalizados con tus diseños",
    description:
      "Sube tus diseños, quítales el fondo y llena un pliego A3 de stickers con el acabado que elijas.",
  },
  ca: {
    title: "Visual — adhesius personalitzats amb els teus dissenys",
    description:
      "Puja els teus dissenys, treu-los el fons i omple un full A3 d'adhesius amb l'acabat que triïs.",
  },
} satisfies Record<string, Metadata>;

export async function generateMetadata(): Promise<Metadata> {
  return METADATOS[await idiomaActual()];
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const idioma = await idiomaActual();
  return (
    <html lang={idioma} className={principal.variable}>
      <body>
        <ProveedorIdioma idioma={idioma}>
          <Header />
          <main>{children}</main>
          <Footer />
        </ProveedorIdioma>
      </body>
    </html>
  );
}
