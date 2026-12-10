import { api } from "@/shared/api/axiosInstance";
import type { Paginated } from "@/shared/types/api";

import type {
  ComponenteReceta,
  InventarioItem,
  Lote,
  LotePorVencer,
  Movimiento,
  MovimientoInput,
  Stock,
  TipoItem,
} from "../types/inventario";

/** "producto" → /productos, "ingrediente" → /ingredientes */
const base = (tipo: TipoItem) => (tipo === "producto" ? "/productos" : "/ingredientes");

export const inventarioApi = {
  async listar(tipo: TipoItem, search: string, soloBajoMinimo: boolean): Promise<InventarioItem[]> {
    const { data } = await api.get<InventarioItem[]>(
      `/inventario/${tipo === "producto" ? "productos" : "ingredientes"}`,
      { params: { search: search || undefined, solo_bajo_minimo: soloBajoMinimo || undefined } },
    );
    return data;
  },

  async porVencer(dias: number): Promise<LotePorVencer[]> {
    const { data } = await api.get<LotePorVencer[]>("/inventario/por-vencer", { params: { dias } });
    return data;
  },

  async stock(tipo: TipoItem, id: number): Promise<Stock> {
    const { data } = await api.get<Stock>(`${base(tipo)}/${id}/stock`);
    return data;
  },

  async movimientos(tipo: TipoItem, id: number, page: number): Promise<Paginated<Movimiento>> {
    const { data } = await api.get<Paginated<Movimiento>>(`${base(tipo)}/${id}/movimientos`, {
      params: { page, size: 10 },
    });
    return data;
  },

  async registrar(tipo: TipoItem, id: number, datos: MovimientoInput): Promise<Movimiento[]> {
    const { data } = await api.post<Movimiento[]>(`${base(tipo)}/${id}/movimientos`, datos);
    return data;
  },

  async lotes(productoId: number): Promise<Lote[]> {
    const { data } = await api.get<Lote[]>(`/productos/${productoId}/lotes`);
    return data;
  },

  async recetaElaborado(id: number): Promise<ComponenteReceta[]> {
    const { data } = await api.get<ComponenteReceta[]>(`/ingredientes/${id}/receta`);
    return data;
  },

  async guardarRecetaElaborado(id: number, items: ComponenteReceta[]): Promise<ComponenteReceta[]> {
    const { data } = await api.put<ComponenteReceta[]>(`/ingredientes/${id}/receta`, { items });
    return data;
  },
};
