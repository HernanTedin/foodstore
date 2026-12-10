export interface CategoriaResumen {
  id: number;
  nombre: string;
  es_principal: boolean;
}

export interface ProductoAdmin {
  id: number;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  /** El backend manda el precio como texto ("4500.00") para no perder decimales. */
  precio_base: string;
  disponible: boolean;
  stock_minimo: number;
  categorias: CategoriaResumen[];
  /** Derivado del libro de movimientos. Decimal: llega como texto. */
  stock_disponible: string;
  created_at: string;
  deleted_at: string | null;
}

/** Un ingrediente de la receta tal como llega del backend. */
export interface RecetaItem {
  ingrediente_id: number;
  nombre: string;
  es_alergeno: boolean;
  cantidad_requerida: string;
  unidad_medida: string;
  es_removible: boolean;
}

/** Detalle de un producto: lo de la lista + su receta y sus alérgenos. */
export interface ProductoDetalle extends ProductoAdmin {
  receta: RecetaItem[];
  alergenos: string[];
}

export type EstadoListado = "activos" | "inactivos" | "todos";
export type FiltroDisponible = "" | "si" | "no";

export interface ProductosFiltros {
  page: number;
  size: number;
  search: string;
  categoriaId: string;
  disponible: FiltroDisponible;
  estado: EstadoListado;
}

export interface ProductoInput {
  nombre: string;
  descripcion: string | null;
  precio_base: number;
  stock_minimo: number;
  disponible: boolean;
  categoria_ids: number[];
  categoria_principal_id: number | null;
}

/** Un ingrediente de la receta tal como se manda al backend. */
export interface RecetaItemInput {
  ingrediente_id: number;
  cantidad_requerida: number;
  unidad_medida: string;
  es_removible: boolean;
}
