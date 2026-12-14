import type { EstadoPedido } from "@/shared/types/pedidos";

type Tono = "neutral" | "accent" | "success" | "danger";

/** Nombre para mostrar y color de cada estado. En retiro, EN_CAMINO es "listo para retirar". */
export function etiquetaEstado(estado: EstadoPedido, esRetiro = false): string {
  switch (estado) {
    case "PENDIENTE":
      return "Pendiente de pago";
    case "CONFIRMADO":
      return "Confirmado";
    case "EN_PREPARACION":
      return "En preparación";
    case "EN_CAMINO":
      return esRetiro ? "Listo para retirar" : "En camino";
    case "ENTREGADO":
      return "Entregado";
    case "CANCELADO":
      return "Cancelado";
  }
}

export const TONO_ESTADO: Record<EstadoPedido, Tono> = {
  PENDIENTE: "accent",
  CONFIRMADO: "neutral",
  EN_PREPARACION: "neutral",
  EN_CAMINO: "neutral",
  ENTREGADO: "success",
  CANCELADO: "danger",
};

export const ESTADOS: EstadoPedido[] = [
  "PENDIENTE",
  "CONFIRMADO",
  "EN_PREPARACION",
  "EN_CAMINO",
  "ENTREGADO",
  "CANCELADO",
];

/** Copia del mapa del backend (core/fsm.py), solo para mostrar el botón correcto.
 *  Quien decide es el backend: si no corresponde, responde 409. */
const SIGUIENTE: Partial<Record<EstadoPedido, EstadoPedido>> = {
  CONFIRMADO: "EN_PREPARACION",
  EN_PREPARACION: "EN_CAMINO",
  EN_CAMINO: "ENTREGADO",
};

export function siguienteEstado(estado: EstadoPedido): EstadoPedido | null {
  return SIGUIENTE[estado] ?? null;
}

export function esTerminal(estado: EstadoPedido): boolean {
  return estado === "ENTREGADO" || estado === "CANCELADO";
}

/** El cliente solo puede cancelar antes de que el pedido entre a la cocina. */
export function clientePuedeCancelar(estado: EstadoPedido): boolean {
  return estado === "PENDIENTE" || estado === "CONFIRMADO";
}

export const NOMBRE_FORMA_PAGO: Record<string, string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  MERCADOPAGO: "MercadoPago",
};

export function formatearFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Arma el número para WhatsApp (wa.me) a partir de un teléfono argentino escrito
 * de cualquier forma: "261 555-1234", "0261 15 555 1234", "+54 9 261 5551234".
 * Devuelve null si no tiene suficientes dígitos.
 */
export function numeroWhatsApp(telefono: string | null): string | null {
  if (!telefono) return null;
  let d = telefono.replace(/\D/g, "");
  if (d.startsWith("549")) return d.length >= 12 ? d : null;
  if (d.startsWith("54")) d = d.slice(2);
  if (d.startsWith("0")) d = d.slice(1);
  // Con el "15" del celular sobran 2 dígitos: en el formato internacional no va.
  if (d.length === 12) d = d.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2");
  return d.length === 10 ? `549${d}` : null;
}
