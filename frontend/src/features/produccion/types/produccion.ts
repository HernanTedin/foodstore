export type EstadoOrden = "PLANIFICADA" | "EN_PROCESO" | "COMPLETADA" | "CANCELADA";

export interface OrdenProduccion {
  id: number;
  producto_id: number | null;
  ingrediente_id: number | null;
  nombre: string;
  es_producto: boolean;
  cantidad_a_producir: string;
  estado: EstadoOrden;
  motivo_cancelacion: string | null;
  created_at: string;
  updated_at: string;
  /** Lo que la orden reservó al planificarse. */
  insumos: { ingrediente_id: number; nombre: string; cantidad: string }[];
}

export interface OrdenInput {
  producto_id: number | null;
  ingrediente_id: number | null;
  cantidad_a_producir: number;
}

/** Un producto o insumo que se puede elegir al planificar una orden. */
export interface OpcionProduccion {
  id: number;
  nombre: string;
  es_elaborado: boolean;
}
