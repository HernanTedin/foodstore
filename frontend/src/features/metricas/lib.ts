/** Color de una sola serie: el naranja oscuro de la marca (contraste suficiente sobre blanco). */
export const COLOR_SERIE = "#c2410c";
/** Grilla y ejes: recesivos. */
export const COLOR_GRILLA = "#e2e8f0";
export const COLOR_EJE = "#64748b";

/** "YYYY-MM-DD" de una fecha local (sin pasar por UTC). */
export function isoLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Rango de los últimos `dias` días, hoy incluido. */
export function ultimosDias(dias: number): { desde: string; hasta: string } {
  const hasta = new Date();
  const desde = new Date();
  desde.setDate(hasta.getDate() - (dias - 1));
  return { desde: isoLocal(desde), hasta: isoLocal(hasta) };
}

/** "2026-12-10" → "10/12" */
export function diaCorto(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/** Montos compactos para el eje: 15000 → "$15 mil". */
export function pesosCompacto(v: number): string {
  return `$${new Intl.NumberFormat("es-AR", { notation: "compact", maximumFractionDigits: 1 }).format(v)}`;
}

export const NOMBRE_MOTIVO: Record<string, string> = {
  VENCIMIENTO: "Vencimiento",
  ROTURA: "Rotura",
  CONSUMO_INTERNO: "Consumo interno",
  ERROR_PRODUCCION: "Error de producción",
};
