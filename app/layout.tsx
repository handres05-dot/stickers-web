import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { BarraAviso } from "@/components/BarraAviso";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ProveedorIdioma } from "@/components/idioma/ProveedorIdioma";
import { idiomaActual } from "@/lib/idioma/servidor";

// identidad-visual.md v5 (Taller Cálido): dos familias y ninguna más.
// Geist lleva todo lo que se lee —titulares y texto corrido—. Geist Mono
// queda para la mesa técnica del editor: milímetros, cotas y estados.
//
// Fuera Unbounded, que llevaba el titular de la portada: una display
// geométrica se pelea con la neogrotesca en vez de acompañarla.
const principal = Geist({
  subsets: ["latin"],
  variable: "--font-principal",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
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
    <html lang={idioma} className={`${principal.variable} ${mono.variable}`}>
      <body>
        <ProveedorIdioma idioma={idioma}>
          <BarraAviso />
          <Header />
          <main>{children}</main>
          <Footer />
        </ProveedorIdioma>
      </body>
    </html>
  );
}
