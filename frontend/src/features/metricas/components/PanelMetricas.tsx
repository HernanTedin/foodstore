import { useState } from "react";
import { Link } from "react-router";

import { etiquetaEstado } from "@/features/pedidos/lib/estados";
import type { EstadoPedido } from "@/features/pedidos/types/pedidos";
import { Skeleton } from "@/shared/components/Skeleton";
import { formatearPrecio } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";

import { useMermas, useResumen, useStockBajo, useTopProductos, useVentas } from "../hooks/useMetricas";
import { NOMBRE_MOTIVO, ultimosDias } from "../lib";
import { BarrasHorizontales } from "./BarrasHorizontales";
import { Kpi, Tarjeta } from "./Tarjeta";
import { VentasChart } from "./VentasChart";

const RANGOS = [7, 30, 90];
const ORDEN_ESTADOS: EstadoPedido[] = ["PENDIENTE", "CONFIRMADO", "EN_PREPARACION", "EN_CAMINO", "ENTREGADO", "CANCELADO"];

/**
 * Panel con métricas. ADMIN ve todo; STOCK ve solo stock bajo, vencimientos y mermas.
 * El período elegido (7/30/90 días) se aplica a todos los gráficos.
 */
export function PanelMetricas({ esAdmin }: { esAdmin: boolean }) {
  const [dias, setDias] = useState(30);
  const { desde, hasta } = ultimosDias(dias);
  const resumen = useResumen(esAdmin);
  const ventas = useVentas(desde, hasta, esAdmin);
  const top = useTopProductos(desde, hasta, esAdmin);
  const stock = useStockBajo();
  const mermas = useMermas(desde, hasta);
  const r = resumen.data;

  return (
    <div className="flex flex-col gap-4">
      {/* Filtro del período: una fila, arriba de los gráficos */}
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
              {r ? (
                <ul className="flex flex-col divide-y divide-surface-border text-sm">
                  {ORDEN_ESTADOS.map((e) => (
                    <li key={e} className="flex items-center justify-between py-2">
                      <span className="text-navy-700">{etiquetaEstado(e)}</span>
                      <span className="font-semibold text-navy-900 tabular-nums">{r.pedidos_por_estado[e] ?? 0}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Skeleton className="h-48 w-full" />
              )}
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
    </div>
  );
}
