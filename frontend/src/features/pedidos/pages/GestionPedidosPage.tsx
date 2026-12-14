import { useState } from "react";
import { Link } from "react-router";

import { DataTable, type Column } from "@/shared/components/DataTable";
import { Paginacion } from "@/shared/components/Paginacion";
import { formatearPrecio } from "@/shared/lib/format";

import { EstadoBadge } from "../components/EstadoBadge";
import { usePedidos } from "../hooks/usePedidos";
import {
  ESTADOS,
  etiquetaEstado,
  formatearFecha,
  NOMBRE_FORMA_PAGO,
} from "@/shared/lib/estadosPedido";
import type { EstadoPedido, PedidoResumen } from "../types/pedidos";

const CAMPO =
  "h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none";

/** Personal (ADMIN y PEDIDOS): todos los pedidos con filtros por estado y fechas. */
export default function GestionPedidosPage() {
  const [page, setPage] = useState(1);
  // Por defecto, los que esperan que el local haga algo: pendientes de pago.
  const [estado, setEstado] = useState<EstadoPedido | "">("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");

  const { data, isLoading, isError } = usePedidos({ page, size: 10, estado, desde, hasta });

  const columnas: Column<PedidoResumen>[] = [
    {
      key: "pedido",
      header: "Pedido",
      render: (p) => (
        <Link to={`/pedidos/${p.id}`} className="font-semibold text-accent-700 hover:underline">
          #{p.id}
        </Link>
      ),
    },
    {
      key: "cliente",
      header: "Cliente",
      render: (p) => (p.cliente ? `${p.cliente.nombre} ${p.cliente.apellido}` : "—"),
    },
    { key: "fecha", header: "Fecha", render: (p) => formatearFecha(p.created_at) },
    {
      key: "entrega",
      header: "Entrega",
      render: (p) => (p.es_retiro ? "Retiro" : "Envío"),
    },
    {
      key: "pago",
      header: "Pago",
      render: (p) => NOMBRE_FORMA_PAGO[p.forma_pago_codigo] ?? p.forma_pago_codigo,
    },
    {
      key: "total",
      header: "Total",
      render: (p) => <span className="font-medium">{formatearPrecio(p.total)}</span>,
    },
    {
      key: "estado",
      header: "Estado",
      render: (p) => <EstadoBadge estado={p.estado} esRetiro={p.es_retiro} />,
    },
    {
      key: "acciones",
      header: "Acciones",
      render: (p) => (
        <Link
          to={`/pedidos/${p.id}`}
          className="rounded-md px-3 py-2 text-sm font-medium text-navy-700 hover:bg-surface-muted md:px-2 md:py-1 md:text-xs"
        >
          Ver y gestionar
        </Link>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-navy-900">Pedidos</h1>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="flex flex-col gap-1 text-sm font-medium text-navy-900">
          Estado
          <select
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value as EstadoPedido | "");
              setPage(1);
            }}
            className={CAMPO}
          >
            <option value="">Todos</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>
                {etiquetaEstado(e)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-navy-900">
          Desde
          <input
            type="date"
            value={desde}
            onChange={(e) => {
              setDesde(e.target.value);
              setPage(1);
            }}
            className={CAMPO}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-navy-900">
          Hasta
          <input
            type="date"
            value={hasta}
            min={desde || undefined}
            onChange={(e) => {
              setHasta(e.target.value);
              setPage(1);
            }}
            className={CAMPO}
          />
        </label>
        {(estado || desde || hasta) && (
          <button
            type="button"
            onClick={() => {
              setEstado("");
              setDesde("");
              setHasta("");
              setPage(1);
            }}
            className="h-10 rounded-lg px-3 text-sm font-medium text-accent-700 hover:bg-surface"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {isError && (
        <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">
          No pudimos cargar los pedidos.
        </p>
      )}

      <DataTable
        columns={columnas}
        rows={data?.items}
        getRowId={(p) => p.id}
        loading={isLoading}
        emptyTitle="No hay pedidos con estos filtros"
        footer={
          data && (
            <Paginacion page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
          )
        }
      />
    </div>
  );
}
