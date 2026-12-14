import { api } from "@/shared/api/axiosInstance";
import type { Paginated } from "@/shared/types/api";

import type { EstadoOrden, OpcionProduccion, OrdenInput, OrdenProduccion } from "../types/produccion";

export const produccionApi = {
  async listar(page: number, estado: EstadoOrden | ""): Promise<Paginated<OrdenProduccion>> {
    const { data } = await api.get<Paginated<OrdenProduccion>>("/produccion", {
      params: { page, size: 10, estado: estado || undefined },
    });
    return data;
  },
  async planificar(datos: OrdenInput): Promise<OrdenProduccion> {
    const { data } = await api.post<OrdenProduccion>("/produccion", datos);
    return data;
  },
  async iniciar(id: number): Promise<OrdenProduccion> {
    const { data } = await api.patch<OrdenProduccion>(`/produccion/${id}/iniciar`);
    return data;
  },
  async completar(id: number, lote: { codigo_lote: string; fecha_vencimiento: string } | null): Promise<OrdenProduccion> {
    const { data } = await api.patch<OrdenProduccion>(`/produccion/${id}/completar`, lote ?? {});
    return data;
  },
  async cancelar(id: number, motivo: string): Promise<OrdenProduccion> {
    const { data } = await api.patch<OrdenProduccion>(`/produccion/${id}/cancelar`, { motivo });
    return data;
  },
  /** Qué se puede producir: productos o insumos (con su marca de elaborado). */
  async opciones(tipo: "producto" | "ingrediente"): Promise<OpcionProduccion[]> {
    const ruta = tipo === "producto" ? "/inventario/productos" : "/inventario/ingredientes";
    const { data } = await api.get<OpcionProduccion[]>(ruta);
    return data;
  },
};
