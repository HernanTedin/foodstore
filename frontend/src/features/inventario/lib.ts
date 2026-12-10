import type { TipoMovimiento } from "./types/inventario";

/** "12.500" → "12,5" */
export function cantidad(valor: string | number): string {
  return Number(valor).toLocaleString("es-AR", { maximumFractionDigits: 3 });
}

export function fecha(iso: string, conHora = false): string {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export const NOMBRE_MOVIMIENTO: Record<TipoMovimiento, string> = {
  ENTRADA: "Entrada",
  SALIDA: "Salida",
  RESERVA: "Reserva",
  LIBERACION_RESERVA: "Liberación de reserva",
  MERMA: "Merma",
  AJUSTE_POSITIVO: "Ajuste +",
  AJUSTE_NEGATIVO: "Ajuste −",
};

/** Suma (+), resta (−) o solo afecta el disponible (reserva/liberación). */
export const SIGNO: Record<TipoMovimiento, string> = {
  ENTRADA: "+",
  AJUSTE_POSITIVO: "+",
  LIBERACION_RESERVA: "+",
  SALIDA: "−",
  MERMA: "−",
  AJUSTE_NEGATIVO: "−",
  RESERVA: "−",
};

export const MOTIVOS_MERMA = [
  { value: "VENCIMIENTO", label: "Vencimiento" },
  { value: "ROTURA", label: "Rotura" },
  { value: "CONSUMO_INTERNO", label: "Consumo interno" },
  { value: "ERROR_PRODUCCION", label: "Error de producción" },
];
