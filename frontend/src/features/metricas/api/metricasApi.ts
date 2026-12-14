import { api } from "@/shared/api/axiosInstance";

import type { Paginated } from "@/shared/types/api";

import type {
  MermaPorMotivo,
  OrdenEnCurso,
  PanelPedidos,
  PuntoVentas,
  Resumen,
  StockBajo,
  TopProducto,
} from "../types/metricas";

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
  async panelPedidos(): Promise<PanelPedidos> {
    const { data } = await api.get<PanelPedidos>("/admin/metrics/pedidos");
    return data;
  },
  /** Órdenes planificadas y en proceso (las más nuevas primero). */
  async produccionEnCurso(): Promise<OrdenEnCurso[]> {
    const pedir = (estado: string) =>
      api.get<Paginated<OrdenEnCurso>>("/produccion", { params: { estado, size: 5 } }).then((r) => r.data.items);
    const [enProceso, planificadas] = await Promise.all([pedir("EN_PROCESO"), pedir("PLANIFICADA")]);
    return [...enProceso, ...planificadas];
  },
};
