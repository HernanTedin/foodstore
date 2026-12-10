import { useState } from "react";
import { Link, useParams } from "react-router";

import { useProductoDetalle } from "@/features/productos/hooks/useProductos";
import { Paginacion } from "@/shared/components/Paginacion";
import { Skeleton } from "@/shared/components/Skeleton";
import { Badge } from "@/shared/ui/Badge";
import { useAuthStore } from "@/store/authStore";

import { BOTON_PRIMARIO, BOTON_SECUNDARIO, ERROR, TARJETA } from "../components/estilos";
import { MovimientoFormModal } from "../components/MovimientoFormModal";
import { RecetaElaboradoModal } from "../components/RecetaElaboradoModal";
import { useInventario, useLotes, useMovimientos, useRecetaElaborado, useStock } from "../hooks/useInventario";
import { cantidad, fecha, NOMBRE_MOVIMIENTO, SIGNO } from "../lib";
import type { TipoItem } from "../types/inventario";

/** Detalle de stock de un producto o insumo: números, lotes, historial y alta de movimientos. */
export default function ItemInventarioPage() {
  const params = useParams();
  const tipo: TipoItem = params.tipo === "ingrediente" ? "ingrediente" : "producto";
  const id = Number(params.id);
  const esProducto = tipo === "producto";
  const esAdmin = useAuthStore((s) => s.hasRole("ADMIN"));

  const [page, setPage] = useState(1);
  const [cargando, setCargando] = useState(false);
  const [editandoReceta, setEditandoReceta] = useState(false);

  const stock = useStock(tipo, id);
  const movs = useMovimientos(tipo, id, page);
  const lotes = useLotes(id, esProducto);
  // El nombre sale del listado (ya está en caché) o del detalle del producto.
  const listado = useInventario(tipo, "", false);
  const producto = useProductoDetalle(esProducto ? id : undefined);
  const item = listado.data?.find((x) => x.id === id);
  const nombre = item?.nombre ?? producto.data?.nombre ?? (esProducto ? "Producto" : "Insumo");
  const esElaborado = item?.es_elaborado ?? false;
  const receta = useRecetaElaborado(id, !esProducto);

  if (stock.isError) {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className={ERROR}>No encontramos este ítem.</p>
        <Link to="/inventario" className="text-sm font-medium text-accent-700 hover:underline">Volver</Link>
      </div>
    );
  }

  const s = stock.data;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <Link to={`/inventario?tab=${esProducto ? "productos" : "ingredientes"}`} className="text-sm font-medium text-accent-700 hover:underline">
        ← Inventario
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-navy-900">{nombre}</h1>
          <Badge>{esProducto ? "Producto" : esElaborado ? "Insumo elaborado" : "Insumo"}</Badge>
        </div>
        <button type="button" onClick={() => setCargando(true)} className={BOTON_PRIMARIO}>
          Cargar movimiento
        </button>
      </div>

      {/* Números */}
      {!s ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className={TARJETA}>
            <p className="text-sm text-navy-500">Stock real</p>
            <p className="text-2xl font-bold text-navy-900">{cantidad(s.stock_real)}</p>
            <p className="text-xs text-navy-500">Lo que hay físicamente.</p>
          </div>
          <div className={TARJETA}>
            <p className="text-sm text-navy-500">Disponible</p>
            <p className={`text-2xl font-bold ${Number(s.stock_disponible) <= 0 ? "text-danger-600" : "text-navy-900"}`}>
              {cantidad(s.stock_disponible)}
            </p>
            <p className="text-xs text-navy-500">Real menos lo reservado para pedidos u órdenes.</p>
          </div>
          <div className={`${TARJETA} col-span-2 sm:col-span-1`}>
            <p className="text-sm text-navy-500">Mínimo</p>
            <p className="text-2xl font-bold text-navy-900">{s.stock_minimo}</p>
            {s.bajo_minimo && <Badge tone="accent">Por debajo del mínimo</Badge>}
          </div>
        </div>
      )}

      {/* Receta del elaborado */}
      {!esProducto && esElaborado && (
        <section className={TARJETA}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-navy-900">Receta (por unidad)</h2>
            {esAdmin && (
              <button type="button" onClick={() => setEditandoReceta(true)} className={BOTON_SECUNDARIO}>
                Editar receta
              </button>
            )}
          </div>
          {receta.data && receta.data.length === 0 && (
            <p className="text-sm text-navy-500">Sin receta: no se puede producir hasta cargarla.</p>
          )}
          <ul className="text-sm text-navy-700">
            {receta.data?.map((r) => (
              <li key={r.componente_id}>
                {cantidad(r.cantidad_requerida)} {r.unidad_medida} de {r.nombre}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Lotes */}
      {esProducto && lotes.data && lotes.data.length > 0 && (
        <section className={TARJETA}>
          <h2 className="font-semibold text-navy-900">Lotes</h2>
          <ul className="flex flex-col divide-y divide-surface-border">
            {lotes.data.map((l) => (
              <li key={l.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 text-sm ${Number(l.stock_real) <= 0 ? "opacity-60" : ""}`}>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-navy-900">{l.codigo_lote}</span>
                  {l.vencido ? <Badge tone="danger">Vencido</Badge> : <span className="text-navy-500">vence {fecha(l.fecha_vencimiento)}</span>}
                </span>
                <span className="text-navy-700">
                  {cantidad(l.stock_real)} real · {cantidad(l.stock_disponible)} disp. (ingresaron {cantidad(l.cantidad_inicial)})
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Historial */}
      <section className={TARJETA}>
        <h2 className="font-semibold text-navy-900">Movimientos</h2>
        {movs.data && movs.data.items.length === 0 && <p className="text-sm text-navy-500">Todavía no hay movimientos.</p>}
        <ul className="flex flex-col divide-y divide-surface-border">
          {movs.data?.items.map((m) => (
            <li key={m.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
              <div>
                <p className="font-medium text-navy-900">
                  {NOMBRE_MOVIMIENTO[m.tipo]}
                  {m.codigo_lote && <span className="font-normal text-navy-500"> · lote {m.codigo_lote}</span>}
                </p>
                <p className="text-navy-500">
                  {fecha(m.fecha_registro, true)}
                  {m.pedido_id && <> · pedido #{m.pedido_id}</>}
                  {m.orden_produccion_id && <> · orden #{m.orden_produccion_id}</>}
                  {m.motivo && <> · {m.motivo}</>}
                </p>
              </div>
              <span className={`font-semibold ${SIGNO[m.tipo] === "+" ? "text-success-600" : "text-danger-600"}`}>
                {SIGNO[m.tipo]}
                {cantidad(m.cantidad)}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-navy-500">
          Reserva y liberación solo cambian el disponible; el resto cambia el stock real.
        </p>
        {movs.data && <Paginacion page={movs.data.page} pages={movs.data.pages} total={movs.data.total} onChange={setPage} />}
      </section>

      {cargando && (
        <MovimientoFormModal tipo={tipo} id={id} nombre={nombre} lotes={lotes.data ?? []} onClose={() => setCargando(false)} />
      )}
      {editandoReceta && receta.data && (
        <RecetaElaboradoModal id={id} nombre={nombre} receta={receta.data} onClose={() => setEditandoReceta(false)} />
      )}
    </div>
  );
}
