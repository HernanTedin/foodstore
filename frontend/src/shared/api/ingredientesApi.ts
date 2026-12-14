import { api } from "@/shared/api/axiosInstance";
import type { Paginated } from "@/shared/types/api";

import type {
  IngredienteAdmin,
  IngredienteInput,
  IngredientesFiltros,
} from "@/shared/types/ingredientes";

export const ingredientesApi = {
  async listar(f: IngredientesFiltros): Promise<Paginated<IngredienteAdmin>> {
    const { data } = await api.get<Paginated<IngredienteAdmin>>(
      "/ingredientes",
      {
        params: {
          page: f.page,
          size: f.size,
          search: f.search || undefined,
          es_alergeno: f.alergeno === "" ? undefined : f.alergeno === "si",
          incluir_inactivos: f.estado === "todos" || undefined,
          solo_inactivos: f.estado === "inactivos" || undefined,
        },
      },
    );
    return data;
  },

  async crear(datos: IngredienteInput): Promise<IngredienteAdmin> {
    const { data } = await api.post<IngredienteAdmin>("/ingredientes", datos);
    return data;
  },

  async actualizar(
    id: number,
    datos: IngredienteInput,
  ): Promise<IngredienteAdmin> {
    const { data } = await api.put<IngredienteAdmin>(
      `/ingredientes/${id}`,
      datos,
    );
    return data;
  },

  async darDeBaja(id: number): Promise<void> {
    await api.delete(`/ingredientes/${id}`);
  },

  /** Deshace la baja lógica (limpia deleted_at). */
  async reactivar(id: number): Promise<void> {
    await api.patch(`/ingredientes/${id}/reactivar`);
  },
};
