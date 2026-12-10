import { api } from "@/shared/api/axiosInstance";
import type { Paginated } from "@/shared/types/api";

import type {
  CotizacionPedido,
  EstadoPedido,
  FormaPago,
  ItemPedidoInput,
  PedidoCreado,
  PedidoDetalle,
  PedidoInput,
  PedidoResumen,
  PedidosFiltros,
} from "../types/pedidos";

export const pedidosApi = {
  async cotizar(
    items: ItemPedidoInput[],
    direccionId: number | null,
  ): Promise<CotizacionPedido> {
    const { data } = await api.post<CotizacionPedido>("/pedidos/cotizar", {
      items,
      direccion_id: direccionId,
    });
    return data;
  },

  async formasDePago(): Promise<FormaPago[]> {
    const { data } = await api.get<FormaPago[]>("/pagos/formas");
    return data;
  },

  /** La Idempotency-Key evita pedidos duplicados si se reintenta el envío. */
  async crear(datos: PedidoInput, clave: string): Promise<PedidoCreado> {
    const { data } = await api.post<PedidoCreado>("/pedidos", datos, {
      headers: { "Idempotency-Key": clave },
    });
    return data;
  },

  /** Cliente: los suyos. Personal (ADMIN, PEDIDOS): todos. */
  async listar(f: PedidosFiltros): Promise<Paginated<PedidoResumen>> {
    const { data } = await api.get<Paginated<PedidoResumen>>("/pedidos", {
      params: {
        page: f.page,
        size: f.size,
        estado: f.estado || undefined,
        desde: f.desde || undefined,
        hasta: f.hasta || undefined,
      },
    });
    return data;
  },

  async detalle(id: number): Promise<PedidoDetalle> {
    const { data } = await api.get<PedidoDetalle>(`/pedidos/${id}`);
    return data;
  },

  async cancelar(id: number, motivo: string): Promise<PedidoDetalle> {
    const { data } = await api.post<PedidoDetalle>(`/pedidos/${id}/cancelar`, {
      motivo,
    });
    return data;
  },

  async cambiarEstado(id: number, estado: EstadoPedido): Promise<PedidoDetalle> {
    const { data } = await api.patch<PedidoDetalle>(`/pedidos/${id}/estado`, {
      estado,
    });
    return data;
  },

  /** Registra el cobro (efectivo o transferencia) y confirma el pedido. */
  async registrarPago(id: number, monto: string, clave: string): Promise<void> {
    await api.post(
      `/pagos/${id}`,
      { monto },
      { headers: { "Idempotency-Key": clave } },
    );
  },
};
