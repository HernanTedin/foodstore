/** Estados del pedido (sección 9.1). Lo usan el panel de métricas y la feature de pedidos. */
export type EstadoPedido =
  | "PENDIENTE"
  | "CONFIRMADO"
  | "EN_PREPARACION"
  | "EN_CAMINO"
  | "ENTREGADO"
  | "CANCELADO";
