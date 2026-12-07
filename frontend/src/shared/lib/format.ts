/** Formatea un precio en pesos: "4500.00" → "$ 4.500,00". */
export function formatearPrecio(valor: string | number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
  }).format(Number(valor));
}
