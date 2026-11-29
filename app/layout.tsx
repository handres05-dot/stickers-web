import type { Metadata } from "next";
import { Geist, Geist_Mono, Unbounded } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ProveedorIdioma } from "@/components/idioma/ProveedorIdioma";
import { idiomaActual } from "@/lib/idioma/servidor";

// identidad-visual.md v3 (Filete): Geist para todo y Geist Mono solo para
// medidas, precios y cantidades. Las dos son variables: un archivo por
// familia, poco peso en móvil.
const principal = Geist({
  subsets: ["latin"],
  variable: "--font-principal",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

// Solo para el titular grande de la portada: una familia más geométrica y
// marcada, que no se confunde con el resto de la tienda (Geist).
const titular = Unbounded({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-titular",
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
    <html lang={idioma} className={`${principal.variable} ${mono.variable} ${titular.variable}`}>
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
