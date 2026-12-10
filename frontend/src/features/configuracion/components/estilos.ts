/** Clases compartidas por las secciones de configuración. */
export const TARJETA =
  "flex flex-col gap-4 rounded-xl border border-surface-border bg-surface p-4 sm:p-5";
export const CAMPO =
  "h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm text-navy-900 focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none";
export const BOTON_PRIMARIO =
  "h-10 rounded-lg bg-accent-600 px-4 text-sm font-semibold text-white hover:bg-accent-700 disabled:opacity-60";
export const BOTON_SECUNDARIO =
  "h-10 rounded-lg border border-surface-border bg-surface px-4 text-sm font-medium text-navy-900 hover:bg-surface-muted disabled:opacity-60";
export const ERROR = "rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800";

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** "19:00:00" → "19:00" (los <input type="time"> trabajan sin segundos). */
export const hhmm = (hora: string | null) => (hora ? hora.slice(0, 5) : "");
