import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { pedidosApi } from "../api/pedidosApi";
import { esTerminal } from "@/shared/lib/estadosPedido";
import type {
  EstadoPedido,
  ItemPedidoInput,
  PedidoInput,
  PedidosFiltros,
} from "../types/pedidos";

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

export function usePedidos(filtros: PedidosFiltros) {
  return useQuery({
    queryKey: ["pedidos", "listado", filtros],
    queryFn: () => pedidosApi.listar(filtros),
    placeholderData: keepPreviousData,
    // Seguimiento: la lista se actualiza sola cada 30 segundos.
    refetchInterval: 30_000,
  });
}

/** Detalle de un pedido. Mientras no termine, se vuelve a pedir cada 15 segundos. */
export function usePedidoDetalle(id: number) {
  return useQuery({
    queryKey: ["pedidos", "detalle", id],
    queryFn: () => pedidosApi.detalle(id),
    refetchInterval: (query) =>
      query.state.data && esTerminal(query.state.data.estado) ? false : 15_000,
  });
}

export function usePedidoAcciones() {
  const queryClient = useQueryClient();
  // Refresca la lista y el detalle: las dos claves empiezan con 'pedidos'.
  const refrescar = () =>
    queryClient.invalidateQueries({ queryKey: ["pedidos"] });

  const cancelar = useMutation({
    mutationFn: (v: { id: number; motivo: string }) =>
      pedidosApi.cancelar(v.id, v.motivo),
    onSuccess: refrescar,
  });

  const cambiarEstado = useMutation({
    mutationFn: (v: { id: number; estado: EstadoPedido }) =>
      pedidosApi.cambiarEstado(v.id, v.estado),
    onSuccess: refrescar,
  });

  const registrarPago = useMutation({
    mutationFn: (v: { id: number; monto: string; clave: string }) =>
      pedidosApi.registrarPago(v.id, v.monto, v.clave),
    onSuccess: refrescar,
  });

  return { cancelar, cambiarEstado, registrarPago };
}
