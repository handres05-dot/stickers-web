// El dinero se guarda y se opera siempre en céntimos enteros. Solo se
// convierte a texto al mostrarlo.

export function formatearEuros(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}
