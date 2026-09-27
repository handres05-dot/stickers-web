"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "./IntroLogo.module.css";

/**
 * Presentación breve del logo sobre la cabecera al cargar la home. Se
 * salta entera si el visitante prefiere menos movimiento, o si ya se vio
 * en esta sesión (no repetir al volver del checkout, por ejemplo). Nunca
 * tapa el botón de compra más de lo justo: compra por impulso desde el
 * móvil, así que esto dura menos de un segundo y medio.
 */
export function IntroLogo() {
  const [visible, setVisible] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    let yaVisto = false;
    try {
      yaVisto = sessionStorage.getItem("intro-logo-visto") === "1";
    } catch {
      // Almacenamiento bloqueado (privado, etc.): se trata como "no visto".
    }

    const prefiereMenosMovimiento = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (yaVisto || prefiereMenosMovimiento) {
      try {
        sessionStorage.setItem("intro-logo-visto", "1");
      } catch {}
      return;
    }

    setVisible(true);
    const salir = setTimeout(() => setSaliendo(true), 850);
    const quitar = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem("intro-logo-visto", "1");
      } catch {}
    }, 1150);

    return () => {
      clearTimeout(salir);
      clearTimeout(quitar);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`${styles.overlay} ${saliendo ? styles.saliendo : ""}`}
      aria-hidden="true"
    >
      <Image
        src="/logo-sticker-planet.svg"
        alt="Sticker Planet"
        width={96}
        height={75}
        className={styles.logo}
        priority
      />
    </div>
  );
}
