/** Los importes y cantidades son Decimal en el backend: llegan como texto. */
export interface Resumen {
  fecha: string;
  ingresos_hoy: string;
  pedidos_hoy: number;
  pagos_hoy: number;
  ticket_promedio: string;
  pedidos_por_estado: Record<string, number>;
  productos_bajo_minimo: number;
  insumos_bajo_minimo: number;
  /** approved, pending, rejected… (vocabulario de MercadoPago). */
  pagos_por_estado: Record<string, number>;
}

export interface PedidoEnCola {
  id: number;
  estado: string;
  es_retiro: boolean;
  unidades: number;
  created_at: string;
}

export interface PanelPedidos {
  pedidos_por_estado: Record<string, number>;
  cola_preparacion: PedidoEnCola[];
}

/** Lo mínimo de una orden de producción para el panel. */
export interface OrdenEnCurso {
  id: number;
  nombre: string;
  cantidad_a_producir: string;
  estado: "PLANIFICADA" | "EN_PROCESO";
}

export interface PuntoVentas {
  fecha: string;
  ingresos: string;
  pagos: number;
}

export interface TopProducto {
  producto_id: number;
  nombre: string;
  unidades: number;
  importe: string;
}

export interface ItemBajo {
  id: number;
  nombre: string;
  stock_minimo: number;
  stock_real: string;
  stock_disponible: string;
}

export interface LoteVence {
  id: number;
  producto_id: number;
  producto_nombre: string;
  codigo_lote: string;
  fecha_vencimiento: string;
  stock_real: string;
  vencido: boolean;
}

export interface StockBajo {
  productos: ItemBajo[];
  insumos: ItemBajo[];
  por_vencer: LoteVence[];
}

export interface MermaPorMotivo {
  motivo: string;
  movimientos: number;
  cantidad_productos: string;
  cantidad_insumos: string;
}
