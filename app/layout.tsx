import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";
// Capa de aspecto. No toca el funcionamiento: quitando esta linea,
// la tienda vuelve exactamente a como estaba.
import "./piel-cuaderno.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

// identidad-visual.md v2: una sola familia para todo. Menos peso en móvil,
// que es desde donde compra el cliente.
const principal = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-principal",
});

export const metadata: Metadata = {
  title: "PliegoStickers — pliegos de stickers personalizados",
  description:
    "Sube tus diseños, quítales el fondo y llena un pliego A3 de stickers con el acabado que elijas.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={principal.variable}>
      <body>
        <Header />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
