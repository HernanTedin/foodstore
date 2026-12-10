/** Una línea que se manda al crear el pedido o al cotizarlo. */
export interface ItemPedidoInput {
  producto_id: number;
  cantidad: number;
  exclusiones: number[];
}

export interface PedidoInput {
  items: ItemPedidoInput[];
  forma_pago_codigo: string;
  /** null = retiro en el local. */
  direccion_id: number | null;
  notas: string | null;
}

export interface CotizacionEnvio {
  cubierta: boolean;
  zona: string | null;
  distancia_km: number | null;
  /** Decimal: llega como texto. */
  costo_envio: string | null;
  pedido_minimo: string | null;
  /** Por qué no se puede enviar (sin ubicación, fuera de zona, pedido mínimo…). */
  motivo: string | null;
}

export interface EstadoLocal {
  abierto: boolean;
  proxima_apertura: string | null;
  motivo: string | null;
}

export interface CotizacionPedido {
  subtotal: string;
  /** null cuando es retiro en el local. */
  envio: CotizacionEnvio | null;
  local: EstadoLocal;
}

export interface FormaPago {
  codigo: string;
  nombre: string;
}

/** Lo mínimo del pedido recién creado (el detalle completo viene después). */
export interface PedidoCreado {
  id: number;
  estado: string;
  total: string;
  forma_pago_codigo: string;
  es_retiro: boolean;
}

// ---------------------------------------------------------------- consultas

export type EstadoPedido =
  | "PENDIENTE"
  | "CONFIRMADO"
  | "EN_PREPARACION"
  | "EN_CAMINO"
  | "ENTREGADO"
  | "CANCELADO";

export interface ClienteResumen {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string | null;
}

/** Una fila de la lista de pedidos. */
export interface PedidoResumen {
  id: number;
  estado: EstadoPedido;
  forma_pago_codigo: string;
  total: string;
  es_retiro: boolean;
  unidades: number;
  created_at: string;
  /** Solo viene cuando la lista la pide el personal. */
  cliente: ClienteResumen | null;
}

export interface LineaPedido {
  id: number;
  producto_id: number;
  nombre: string;
  precio_unitario: string;
  cantidad: number;
  subtotal: string;
  exclusiones: { id: number; nombre: string }[];
}

export interface PagoResumen {
  id: number;
  forma_pago_codigo: string;
  monto: string;
  mp_status: string;
  created_at: string;
}

export interface HistorialItem {
  estado_desde: EstadoPedido | null;
  estado_hasta: EstadoPedido;
  usuario_id: number | null;
  motivo: string | null;
  created_at: string;
}

export interface PedidoDetalle {
  id: number;
  estado: EstadoPedido;
  forma_pago_codigo: string;
  es_retiro: boolean;
  direccion: string | null;
  subtotal: string;
  descuento: string;
  costo_envio: string;
  total: string;
  notas: string | null;
  created_at: string;
  cliente: ClienteResumen;
  lineas: LineaPedido[];
  pago: PagoResumen | null;
  historial: HistorialItem[];
}

export interface PedidosFiltros {
  page: number;
  size: number;
  /** "" = todos los estados. */
  estado: EstadoPedido | "";
  /** Fechas "YYYY-MM-DD"; "" = sin límite. */
  desde: string;
  hasta: string;
}
