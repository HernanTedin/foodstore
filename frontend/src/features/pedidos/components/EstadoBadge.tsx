import { Badge } from "@/shared/ui/Badge";

import { etiquetaEstado, TONO_ESTADO } from "@/shared/lib/estadosPedido";
import type { EstadoPedido } from "../types/pedidos";

export function EstadoBadge({
  estado,
  esRetiro = false,
}: {
  estado: EstadoPedido;
  esRetiro?: boolean;
}) {
  return <Badge tone={TONO_ESTADO[estado]}>{etiquetaEstado(estado, esRetiro)}</Badge>;
}
