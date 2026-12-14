export interface IngredienteAdmin {
  id: number;
  nombre: string;
  es_alergeno: boolean;
  es_elaborado: boolean;
  stock_minimo: number;
  deleted_at: string | null;
}

export type EstadoListado = "activos" | "inactivos" | "todos";
export type FiltroAlergeno = "" | "si" | "no";

export interface IngredientesFiltros {
  page: number;
  size: number;
  search: string;
  alergeno: FiltroAlergeno;
  estado: EstadoListado;
}

export interface IngredienteInput {
  nombre: string;
  es_alergeno: boolean;
  es_elaborado: boolean;
  stock_minimo: number;
}
