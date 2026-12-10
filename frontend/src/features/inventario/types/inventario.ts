/** Las cantidades son Decimal en el backend: llegan como texto ("12.500"). */
export type TipoItem = "producto" | "ingrediente";

export interface InventarioItem {
  id: number;
  nombre: string;
  stock_minimo: number;
  stock_real: string;
  stock_disponible: string;
  bajo_minimo: boolean;
  es_elaborado: boolean;
}

export interface Stock {
  stock_real: string;
  stock_disponible: string;
  stock_minimo: number;
  bajo_minimo: boolean;
}

export type TipoMovimiento =
  | "ENTRADA"
  | "SALIDA"
  | "RESERVA"
  | "LIBERACION_RESERVA"
  | "MERMA"
  | "AJUSTE_POSITIVO"
  | "AJUSTE_NEGATIVO";

/** Los únicos que se cargan a mano (RN-07). */
export type TipoManual = "ENTRADA" | "MERMA" | "AJUSTE_POSITIVO" | "AJUSTE_NEGATIVO";

export interface Movimiento {
  id: number;
  tipo: TipoMovimiento;
  cantidad: string;
  motivo: string | null;
  lote_id: number | null;
  codigo_lote: string | null;
  pedido_id: number | null;
  orden_produccion_id: number | null;
  fecha_registro: string;
}

export interface MovimientoInput {
  tipo: TipoManual;
  cantidad: number;
  motivo: string | null;
  codigo_lote?: string | null;
  fecha_vencimiento?: string | null;
  lote_id?: number | null;
}

export interface Lote {
  id: number;
  codigo_lote: string;
  fecha_vencimiento: string;
  fecha_ingreso: string;
  cantidad_inicial: string;
  stock_real: string;
  stock_disponible: string;
  vencido: boolean;
}

export interface LotePorVencer extends Lote {
  producto_id: number;
  producto_nombre: string;
}

export interface ComponenteReceta {
  componente_id: number;
  nombre?: string | null;
  cantidad_requerida: string | number;
  unidad_medida: string;
}
