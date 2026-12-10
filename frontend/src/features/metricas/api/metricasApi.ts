import { api } from "@/shared/api/axiosInstance";

import type { MermaPorMotivo, PuntoVentas, Resumen, StockBajo, TopProducto } from "../types/metricas";

export const metricasApi = {
  async resumen(): Promise<Resumen> {
    const { data } = await api.get<Resumen>("/admin/metrics/resumen");
    return data;
  },
  async ventas(desde: string, hasta: string): Promise<PuntoVentas[]> {
    const { data } = await api.get<PuntoVentas[]>("/admin/metrics/ventas", { params: { desde, hasta } });
    return data;
  },
  async topProductos(desde: string, hasta: string, limit = 5): Promise<TopProducto[]> {
    const { data } = await api.get<TopProducto[]>("/admin/metrics/top-productos", { params: { desde, hasta, limit } });
    return data;
  },
  async stockBajo(): Promise<StockBajo> {
    const { data } = await api.get<StockBajo>("/admin/metrics/stock-bajo");
    return data;
  },
  async mermas(desde: string, hasta: string): Promise<MermaPorMotivo[]> {
    const { data } = await api.get<MermaPorMotivo[]>("/admin/metrics/mermas", { params: { desde, hasta } });
    return data;
  },
};
