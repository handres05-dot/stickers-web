"use client";

import { useState, type InputHTMLAttributes } from "react";
import { acotarNumero, leerNumero } from "@/lib/numeros";

// Casilla de número que se deja escribir.
//
// Antes cada tecla se acotaba al momento: al borrar la cifra el campo
// saltaba al mínimo, y al escribir "5" quedaba "15"; con un mínimo de 20 mm,
// escribir "35" daba "60". Ahora, mientras se escribe, la casilla enseña lo
// tecleado tal cual. Si es un número dentro del rango se aplica en el acto
// (el pliego se recoloca mientras se escribe); si no, se espera. Al salir
// del campo, o con Intro, se ajusta al rango, y si se quedó vacío vuelve al
// valor que había.

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max"> & {
  valor: number;
  min: number;
  max: number;
  /** Decimales admitidos (0 para enteros). */
  decimales?: number;
  onCambiar: (valor: number) => void;
};

export function CampoNumero({ valor, min, max, decimales = 0, onCambiar, onBlur, onKeyDown, ...resto }: Props) {
  // null: no se está escribiendo, se enseña el valor de verdad.
  const [borrador, setBorrador] = useState<string | null>(null);

  function cerrar() {
    if (borrador === null) return;
    const n = leerNumero(borrador);
    if (n !== null) {
      const acotado = acotarNumero(n, min, max, decimales);
      if (acotado !== valor) onCambiar(acotado);
    }
    setBorrador(null);
  }

  return (
    <input
      {...resto}
      type="text"
      autoComplete="off"
      inputMode={decimales > 0 ? "decimal" : "numeric"}
      value={borrador ?? String(valor)}
      onChange={(e) => {
        const texto = e.target.value;
        setBorrador(texto);
        const n = leerNumero(texto);
        if (n !== null && n >= min && n <= max && Number(n.toFixed(decimales)) === n && n !== valor) {
          onCambiar(n);
        }
      }}
      onBlur={(e) => {
        cerrar();
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") cerrar();
        onKeyDown?.(e);
      }}
    />
  );
}
