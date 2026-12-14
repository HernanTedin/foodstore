import { api } from "@/shared/api/axiosInstance";
import type { Paginated } from "@/shared/types/api";

import type {
  CategoriaAdmin,
  CategoriaInput,
  CategoriaNodo,
  CategoriasFiltros,
} from "@/shared/types/categorias";

export const categoriasApi = {
  async arbol(): Promise<CategoriaNodo[]> {
    const { data } = await api.get<CategoriaNodo[]>("/categorias");
    return data;
  },

  async listar(f: CategoriasFiltros): Promise<Paginated<CategoriaAdmin>> {
    const { data } = await api.get<Paginated<CategoriaAdmin>>(
      "/categorias/listado",
      {
        params: {
          page: f.page,
          size: f.size,
          search: f.search || undefined,
          incluir_inactivos: f.estado === "todos" || undefined,
          solo_inactivos: f.estado === "inactivos" || undefined,
        },
      },
    );
    return data;
  },

  async crear(datos: CategoriaInput): Promise<CategoriaAdmin> {
    const { data } = await api.post<CategoriaAdmin>("/categorias", datos);
    return data;
  },

  async actualizar(id: number, datos: CategoriaInput): Promise<CategoriaAdmin> {
    const { data } = await api.put<CategoriaAdmin>(`/categorias/${id}`, datos);
    return data;
  },

  async darDeBaja(id: number): Promise<void> {
    await api.delete(`/categorias/${id}`);
  },

  /** Deshace la baja lógica (limpia deleted_at). */
  async reactivar(id: number): Promise<void> {
    await api.patch(`/categorias/${id}/reactivar`);
  },
};
