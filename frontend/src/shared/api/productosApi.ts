import { api } from "@/shared/api/axiosInstance";
import type { Paginated } from "@/shared/types/api";

import type {
  ProductoAdmin,
  ProductoDetalle,
  ProductoInput,
  ProductosFiltros,
  RecetaItem,
  RecetaItemInput,
} from "@/shared/types/productos";

export const productosApi = {
  async listar(f: ProductosFiltros): Promise<Paginated<ProductoAdmin>> {
    const { data } = await api.get<Paginated<ProductoAdmin>>("/productos", {
      params: {
        page: f.page,
        size: f.size,
        search: f.search || undefined,
        categoria_id: f.categoriaId || undefined,
        disponible: f.disponible === "" ? undefined : f.disponible === "si",
        incluir_inactivos: f.estado === "todos" || undefined,
        solo_inactivos: f.estado === "inactivos" || undefined,
      },
    });
    return data;
  },

  async detalle(id: number): Promise<ProductoDetalle> {
    const { data } = await api.get<ProductoDetalle>(`/productos/${id}`);
    return data;
  },

  async crear(datos: ProductoInput): Promise<ProductoDetalle> {
    const { data } = await api.post<ProductoDetalle>("/productos", datos);
    return data;
  },

  async actualizar(id: number, datos: ProductoInput): Promise<ProductoDetalle> {
    const { data } = await api.put<ProductoDetalle>(`/productos/${id}`, datos);
    return data;
  },

  async cambiarDisponibilidad(
    id: number,
    disponible: boolean,
  ): Promise<ProductoDetalle> {
    const { data } = await api.patch<ProductoDetalle>(
      `/productos/${id}/disponibilidad`,
      { disponible },
    );
    return data;
  },

  async darDeBaja(id: number): Promise<void> {
    await api.delete(`/productos/${id}`);
  },

  /** Deshace la baja lógica (limpia deleted_at). */
  async reactivar(id: number): Promise<void> {
    await api.patch(`/productos/${id}/reactivar`);
  },

  /** Sube la foto como multipart/form-data (el campo se llama "file"). */
  async subirImagen(id: number, archivo: File): Promise<ProductoDetalle> {
    const formulario = new FormData();
    formulario.append("file", archivo);
    const { data } = await api.post<ProductoDetalle>(
      `/productos/${id}/imagen`,
      formulario,
    );
    return data;
  },

  async guardarReceta(
    id: number,
    items: RecetaItemInput[],
  ): Promise<RecetaItem[]> {
    const { data } = await api.put<RecetaItem[]>(`/productos/${id}/ingredientes`, {
      items,
    });
    return data;
  },
};
