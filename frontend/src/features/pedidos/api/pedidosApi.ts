import { api } from "@/shared/api/axiosInstance";

import type {
  CotizacionPedido,
  FormaPago,
  ItemPedidoInput,
  PedidoCreado,
  PedidoInput,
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
};
