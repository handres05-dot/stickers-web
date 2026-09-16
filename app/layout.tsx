import type { Metadata } from "next";
import { Fredoka, Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

// identidad-visual.md: Fredoka para la marca, Inter para interfaz,
// IBM Plex Mono para datos (mm, precios, códigos).
const marca = Fredoka({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-marca" });
const ui = Inter({ subsets: ["latin"], variable: "--font-ui" });
const dato = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dato" });

export const metadata: Metadata = {
  title: "PliegoStickers — pliegos de stickers personalizados",
  description:
    "Sube tus diseños, quítales el fondo y llena un pliego A3 de stickers con el acabado que elijas.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${marca.variable} ${ui.variable} ${dato.variable}`}>
      <body>
        <Header />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
