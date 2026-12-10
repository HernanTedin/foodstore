import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { metricasApi } from "../api/metricasApi";

// Las métricas se refrescan solas cada minuto mientras el panel está abierto.
const REFRESCO = 60_000;

export function useResumen(habilitado: boolean) {
  return useQuery({ queryKey: ["metricas", "resumen"], queryFn: metricasApi.resumen, enabled: habilitado, refetchInterval: REFRESCO });
}

export function useVentas(desde: string, hasta: string, habilitado: boolean) {
  return useQuery({
    queryKey: ["metricas", "ventas", desde, hasta],
    queryFn: () => metricasApi.ventas(desde, hasta),
    enabled: habilitado,
    placeholderData: keepPreviousData,
  });
}

export function useTopProductos(desde: string, hasta: string, habilitado: boolean) {
  return useQuery({
    queryKey: ["metricas", "top", desde, hasta],
    queryFn: () => metricasApi.topProductos(desde, hasta),
    enabled: habilitado,
    placeholderData: keepPreviousData,
  });
}

export function useStockBajo() {
  return useQuery({ queryKey: ["metricas", "stock-bajo"], queryFn: metricasApi.stockBajo, refetchInterval: REFRESCO });
}

export function useMermas(desde: string, hasta: string) {
  return useQuery({
    queryKey: ["metricas", "mermas", desde, hasta],
    queryFn: () => metricasApi.mermas(desde, hasta),
    placeholderData: keepPreviousData,
  });
}
