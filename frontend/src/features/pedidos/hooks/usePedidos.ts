import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { pedidosApi } from "../api/pedidosApi";
import type { ItemPedidoInput, PedidoInput } from "../types/pedidos";

/** Subtotal, envío y estado del local. Se vuelve a calcular si cambia el carrito o la dirección. */
export function useCotizacion(
  items: ItemPedidoInput[],
  direccionId: number | null,
) {
  return useQuery({
    queryKey: ["pedidos", "cotizacion", items, direccionId],
    queryFn: () => pedidosApi.cotizar(items, direccionId),
    enabled: items.length > 0,
    // Al cambiar de dirección se mantiene la cotización anterior mientras llega la nueva
    // (la página la marca como "calculando"), en vez de vaciar el resumen.
    placeholderData: keepPreviousData,
  });
}

export function useFormasDePago() {
  return useQuery({
    queryKey: ["pagos", "formas"],
    queryFn: pedidosApi.formasDePago,
    staleTime: 5 * 60_000,
  });
}

export function useCrearPedido() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { datos: PedidoInput; clave: string }) =>
      pedidosApi.crear(v.datos, v.clave),
    // Los listados de pedidos quedan viejos: se vuelven a pedir.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pedidos"] }),
  });
}
