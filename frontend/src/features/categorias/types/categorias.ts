/** Categoría tal como la ve el administrador en la tabla. */
export interface CategoriaAdmin {
  id: number;
  parent_id: number | null;
  parent_nombre: string | null;
  nombre: string;
  descripcion: string | null;
  created_at: string;
  deleted_at: string | null;
}

/** Nodo del árbol público: la categoría con sus hijas adentro. */
export interface CategoriaNodo {
  id: number;
  nombre: string;
  descripcion: string | null;
  hijos: CategoriaNodo[];
}

export type EstadoListado = "activos" | "inactivos" | "todos";

export interface CategoriasFiltros {
  page: number;
  size: number;
  search: string;
  estado: EstadoListado;
}

export interface CategoriaInput {
  nombre: string;
  descripcion: string | null;
  parent_id: number | null;
}
