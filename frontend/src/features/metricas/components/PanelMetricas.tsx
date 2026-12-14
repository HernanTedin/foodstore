import { useState } from "react";
import { Link } from "react-router";

import { etiquetaEstado } from "@/shared/lib/estadosPedido";
import type { EstadoPedido } from "@/shared/types/pedidos";
import { Skeleton } from "@/shared/components/Skeleton";
import { formatearPrecio } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";

import {
  useMermas,
  usePanelPedidos,
  useProduccionEnCurso,
  useResumen,
  useStockBajo,
  useTopProductos,
  useVentas,
} from "../hooks/useMetricas";
import { NOMBRE_MOTIVO, ultimosDias } from "../lib";
import type { PedidoEnCola } from "../types/metricas";
import { BarrasHorizontales } from "./BarrasHorizontales";
import { Kpi, Tarjeta } from "./Tarjeta";
import { VentasChart } from "./VentasChart";

const RANGOS = [7, 30, 90];
const ORDEN_ESTADOS: EstadoPedido[] = ["PENDIENTE", "CONFIRMADO", "EN_PREPARACION", "EN_CAMINO", "ENTREGADO", "CANCELADO"];

const NOMBRE_PAGO: Record<string, string> = {
  approved: "Aprobados",
  pending: "Pendientes",
  in_process: "En proceso",
  rejected: "Rechazados",
  cancelled: "Cancelados",
  refunded: "Devueltos",
};

interface Props {
  esAdmin: boolean;
  esStock: boolean;
  esPedidos: boolean;
}

/**
 * Panel según el rol (sección 11.6).
 * - ADMIN: todo (ventas, pedidos, stock, producción, mermas y pagos).
 * - PEDIDOS: pedidos por estado y cola de preparación.
 * - STOCK: stock bajo, lotes por vencer, mermas y órdenes de producción.
 * El período elegido (7/30/90 días) se aplica a todos los gráficos.
 */
export function PanelMetricas({ esAdmin, esStock, esPedidos }: Props) {
  const [dias, setDias] = useState(30);
  const { desde, hasta } = ultimosDias(dias);
  const veStock = esAdmin || esStock;
  const vePedidos = esAdmin || esPedidos;
  const resumen = useResumen(esAdmin);
  const ventas = useVentas(desde, hasta, esAdmin);
  const top = useTopProductos(desde, hasta, esAdmin);
  const stock = useStockBajo(veStock);
  const mermas = useMermas(desde, hasta, veStock);
  const pedidos = usePanelPedidos(vePedidos);
  const produccion = useProduccionEnCurso(veStock);
  const r = resumen.data;
  const porEstado = pedidos.data?.pedidos_por_estado;

  return (
    <div className="flex flex-col gap-4">
      {/* Filtro del período: una fila, arriba de los gráficos */}
      {veStock && (
      <div role="group" aria-label="Período" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-navy-500">Período:</span>
        {RANGOS.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={dias === d}
            onClick={() => setDias(d)}
            className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 font-medium text-navy-700 hover:bg-surface-muted aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
          >
            {d} días
          </button>
        ))}
      </div>
      )}

      {esAdmin && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {!r ? (
              [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)
            ) : (
              <>
                <Kpi etiqueta="Ingresos de hoy" valor={formatearPrecio(r.ingresos_hoy)} detalle={r.pagos_hoy === 1 ? "1 pago registrado" : `${r.pagos_hoy} pagos registrados`} />
                <Kpi etiqueta="Pedidos de hoy" valor={String(r.pedidos_hoy)} />
                <Kpi etiqueta="Ticket promedio de hoy" valor={formatearPrecio(r.ticket_promedio)} />
                <Kpi
                  etiqueta="Pendientes de pago"
                  valor={String(r.pedidos_por_estado.PENDIENTE ?? 0)}
                  detalle={(() => {
                    const n = r.productos_bajo_minimo + r.insumos_bajo_minimo;
                    return n === 1 ? "1 ítem bajo el mínimo" : `${n} ítems bajo el mínimo`;
                  })()}
                />
              </>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Tarjeta titulo={`Ingresos por día · últimos ${dias} días`}>
              {ventas.data ? <VentasChart datos={ventas.data} /> : <Skeleton className="h-56 w-full" />}
            </Tarjeta>
            <Tarjeta titulo="Pedidos por estado" accion={<Link to="/pedidos" className="text-sm font-medium text-accent-700 hover:underline">Ver pedidos</Link>}>
              <ListaEstados porEstado={porEstado} />
            </Tarjeta>
          </div>

          <Tarjeta titulo={`Productos más vendidos · últimos ${dias} días`}>
            {top.data && top.data.length === 0 && <p className="text-sm text-navy-500">Todavía no hay ventas pagadas en este período.</p>}
            {top.data && top.data.length > 0 && (
              <BarrasHorizontales
                unidad="unidades"
                descripcion={`Ranking de productos vendidos: ${top.data.map((t) => `${t.nombre} ${t.unidades}`).join(", ")}`}
                filas={top.data.map((t) => ({
                  etiqueta: t.nombre,
                  valor: t.unidades,
                  detalle: `${t.unidades} unidades · ${formatearPrecio(t.importe)}`,
                }))}
              />
            )}
            {!top.data && <Skeleton className="h-40 w-full" />}
          </Tarjeta>
        </>
      )}

      {esPedidos && !esAdmin && (
        <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
          <Tarjeta titulo="Pedidos por estado" accion={<Link to="/pedidos" className="text-sm font-medium text-accent-700 hover:underline">Ver pedidos</Link>}>
            <ListaEstados porEstado={porEstado} />
          </Tarjeta>
          <ColaPreparacion cola={pedidos.data?.cola_preparacion} />
        </div>
      )}

      {esAdmin && (
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <ColaPreparacion cola={pedidos.data?.cola_preparacion} />
          <Tarjeta titulo="Pagos por estado">
            {!r ? (
              <Skeleton className="h-24 w-full" />
            ) : Object.keys(r.pagos_por_estado).length === 0 ? (
              <p className="text-sm text-navy-500">Todavía no hay pagos registrados.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-surface-border text-sm">
                {Object.entries(r.pagos_por_estado).map(([estado, n]) => (
                  <li key={estado} className="flex items-center justify-between py-2">
                    <span className="text-navy-700">{NOMBRE_PAGO[estado] ?? estado}</span>
                    <span className="font-semibold text-navy-900 tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>
      )}

      {veStock && (
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Stock para revisar" accion={<Link to="/inventario" className="text-sm font-medium text-accent-700 hover:underline">Ir a inventario</Link>}>
          {!stock.data ? (
            <Skeleton className="h-40 w-full" />
          ) : stock.data.productos.length + stock.data.insumos.length + stock.data.por_vencer.length === 0 ? (
            <p className="text-sm text-navy-500">Todo en orden: nada bajo el mínimo ni por vencer.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-surface-border text-sm">
              {stock.data.por_vencer.map((l) => (
                <li key={`l${l.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <Link to={`/inventario/producto/${l.producto_id}`} className="text-navy-900 hover:underline">
                    {l.producto_nombre} · lote {l.codigo_lote}
                  </Link>
                  <Badge tone="danger">{l.vencido ? "Vencido" : `Vence ${new Date(l.fecha_vencimiento).toLocaleDateString("es-AR")}`}</Badge>
                </li>
              ))}
              {[...stock.data.productos.map((x) => ({ ...x, tipo: "producto" })), ...stock.data.insumos.map((x) => ({ ...x, tipo: "ingrediente" }))].map((x) => (
                <li key={`${x.tipo}${x.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <Link to={`/inventario/${x.tipo}/${x.id}`} className="text-navy-900 hover:underline">
                    {x.nombre}
                  </Link>
                  <Badge tone="accent">
                    {Number(x.stock_real).toLocaleString("es-AR")} de {x.stock_minimo} mín.
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta titulo={`Mermas por motivo · últimos ${dias} días`}>
          {mermas.data && mermas.data.length === 0 && <p className="text-sm text-navy-500">No hubo mermas en este período.</p>}
          {mermas.data && mermas.data.length > 0 && (
            <BarrasHorizontales
              unidad="mermas"
              descripcion={`Mermas por motivo: ${mermas.data.map((m) => `${NOMBRE_MOTIVO[m.motivo] ?? m.motivo} ${m.movimientos}`).join(", ")}`}
              filas={mermas.data.map((m) => ({
                etiqueta: NOMBRE_MOTIVO[m.motivo] ?? m.motivo,
                valor: m.movimientos,
                detalle: `${m.movimientos} registros · ${Number(m.cantidad_productos).toLocaleString("es-AR")} en productos, ${Number(m.cantidad_insumos).toLocaleString("es-AR")} en insumos`,
              }))}
            />
          )}
          {!mermas.data && <Skeleton className="h-40 w-full" />}
        </Tarjeta>
      </div>
      )}

      {veStock && (
        <Tarjeta titulo="Producción en curso" accion={<Link to="/produccion" className="text-sm font-medium text-accent-700 hover:underline">Ir a producción</Link>}>
          {!produccion.data ? (
            <Skeleton className="h-20 w-full" />
          ) : produccion.data.length === 0 ? (
            <p className="text-sm text-navy-500">No hay órdenes planificadas ni en proceso.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-surface-border text-sm">
              {produccion.data.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-navy-900">
                    #{o.id} · {Number(o.cantidad_a_producir).toLocaleString("es-AR")} × {o.nombre}
                  </span>
                  <Badge tone={o.estado === "EN_PROCESO" ? "neutral" : "accent"}>
                    {o.estado === "EN_PROCESO" ? "En proceso" : "Planificada"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      )}
    </div>
  );
}


function ListaEstados({ porEstado }: { porEstado: Record<string, number> | undefined }) {
  if (!porEstado) return <Skeleton className="h-48 w-full" />;
  return (
    <ul className="flex flex-col divide-y divide-surface-border text-sm">
      {ORDEN_ESTADOS.map((e) => (
        <li key={e} className="flex items-center justify-between py-2">
          <span className="text-navy-700">{etiquetaEstado(e)}</span>
          <span className="font-semibold text-navy-900 tabular-nums">{porEstado[e] ?? 0}</span>
        </li>
      ))}
    </ul>
  );
}

/** Pagados o en cocina, del que más espera al más nuevo. */
function ColaPreparacion({ cola }: { cola: PedidoEnCola[] | undefined }) {
  return (
    <Tarjeta titulo="Cola de preparación" accion={<Link to="/pedidos" className="text-sm font-medium text-accent-700 hover:underline">Ver pedidos</Link>}>
      {!cola ? (
        <Skeleton className="h-32 w-full" />
      ) : cola.length === 0 ? (
        <p className="text-sm text-navy-500">No hay pedidos para preparar.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border text-sm">
          {cola.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link to={`/pedidos/${p.id}`} className="font-medium text-accent-700 hover:underline">
                Pedido #{p.id}
              </Link>
              <span className="text-navy-500">
                {p.unidades} {p.unidades === 1 ? "producto" : "productos"} · {p.es_retiro ? "Retiro" : "Envío"} ·{" "}
                {new Date(p.created_at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
              </span>
              <Badge tone={p.estado === "EN_PREPARACION" ? "neutral" : "accent"}>
                {etiquetaEstado(p.estado as EstadoPedido, p.es_retiro)}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  );
}
