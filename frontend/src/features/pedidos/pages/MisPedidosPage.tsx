import { useState } from "react";
import { Link } from "react-router";

import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { Paginacion } from "@/shared/components/Paginacion";
import { Skeleton } from "@/shared/components/Skeleton";
import { formatearPrecio } from "@/shared/lib/format";

import { EstadoBadge } from "../components/EstadoBadge";
import { formatearFecha, NOMBRE_FORMA_PAGO } from "@/shared/lib/estadosPedido";
import { usePedidos } from "../hooks/usePedidos";

/** Cliente: sus pedidos, los más nuevos primero. */
export default function MisPedidosPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = usePedidos({
    page,
    size: 10,
    estado: "",
    desde: "",
    hasta: "",
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-navy-900">Mis pedidos</h1>

      {isError && (
        <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">
          No pudimos cargar tus pedidos.
        </p>
      )}

      {isLoading && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {data && data.items.length === 0 && (
        <div className="rounded-xl border border-surface-border bg-surface">
          <EstadoVacio
            titulo="Todavía no hiciste pedidos"
            descripcion="Cuando hagas uno, vas a poder seguir su estado desde acá."
            accion={
              <Link
                to="/catalogo"
                className="inline-flex h-10 items-center rounded-lg bg-accent-600 px-5 text-sm font-semibold text-white hover:bg-accent-700"
              >
                Ver el menú
              </Link>
            }
          />
        </div>
      )}

      {data && data.items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {data.items.map((p) => (
            <li key={p.id}>
              <Link
                to={`/mis-pedidos/${p.id}`}
                className="flex flex-col gap-2 rounded-xl border border-surface-border bg-surface p-4 hover:shadow-md focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy-900">Pedido #{p.id}</span>
                    <EstadoBadge estado={p.estado} esRetiro={p.es_retiro} />
                  </div>
                  <p className="text-sm text-navy-500">
                    {formatearFecha(p.created_at)} · {p.unidades}{" "}
                    {p.unidades === 1 ? "producto" : "productos"} ·{" "}
                    {p.es_retiro ? "Retiro en el local" : "Envío"} ·{" "}
                    {NOMBRE_FORMA_PAGO[p.forma_pago_codigo] ?? p.forma_pago_codigo}
                  </p>
                </div>
                <span className="text-lg font-bold text-navy-900">
                  {formatearPrecio(p.total)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {data && (
        <div className="rounded-xl bg-surface">
          <Paginacion page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </div>
      )}
    </div>
  );
}
