import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { DataTable, type Column } from "@/shared/components/DataTable";
import { useDebouncedValue } from "@/shared/lib/useDebouncedValue";
import { Badge } from "@/shared/ui/Badge";

import { CAMPO, ERROR } from "../components/estilos";
import { useInventario, usePorVencer } from "../hooks/useInventario";
import { cantidad, fecha } from "../lib";
import type { InventarioItem, LotePorVencer, TipoItem } from "../types/inventario";

const PESTANAS = [
  { id: "productos", label: "Productos" },
  { id: "ingredientes", label: "Insumos" },
  { id: "vencimientos", label: "Por vencer" },
] as const;

/** Inventario (ADMIN y STOCK): stock calculado de productos e insumos, y lotes por vencer. */
export default function InventarioPage() {
  const [params, setParams] = useSearchParams();
  const pestana = PESTANAS.find((p) => p.id === params.get("tab"))?.id ?? "productos";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Inventario</h1>
        <Link to="/produccion" className="text-sm font-medium text-accent-700 hover:underline">
          Ir a producción →
        </Link>
      </div>

      <div role="tablist" aria-label="Secciones" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setParams({ tab: p.id }, { replace: true })}
            className="shrink-0 rounded-lg px-4 py-2 text-sm font-medium text-navy-700 hover:bg-surface aria-selected:bg-navy-900 aria-selected:text-white"
          >
            {p.label}
          </button>
        ))}
      </div>

      {pestana === "vencimientos" ? (
        <PorVencer />
      ) : (
        <Listado key={pestana} tipo={pestana === "productos" ? "producto" : "ingrediente"} />
      )}
    </div>
  );
}

function Listado({ tipo }: { tipo: TipoItem }) {
  const [texto, setTexto] = useState("");
  const [soloBajo, setSoloBajo] = useState(false);
  const search = useDebouncedValue(texto, 400);
  const { data, isLoading, isError } = useInventario(tipo, search, soloBajo);

  const columnas: Column<InventarioItem>[] = [
    {
      key: "nombre",
      header: "Nombre",
      render: (x) => (
        <span className="flex flex-wrap items-center gap-2">
          <Link to={`/inventario/${tipo}/${x.id}`} className="font-medium text-accent-700 hover:underline">
            {x.nombre}
          </Link>
          {x.es_elaborado && <Badge>Elaborado</Badge>}
        </span>
      ),
    },
    { key: "real", header: "Stock real", render: (x) => cantidad(x.stock_real) },
    {
      key: "disponible",
      header: "Disponible",
      render: (x) => (
        <span className={Number(x.stock_disponible) <= 0 ? "font-semibold text-danger-600" : ""}>{cantidad(x.stock_disponible)}</span>
      ),
    },
    { key: "minimo", header: "Mínimo", render: (x) => x.stock_minimo },
    {
      key: "estado",
      header: "Estado",
      render: (x) =>
        Number(x.stock_real) <= 0 ? (
          <Badge tone="danger">Sin stock</Badge>
        ) : x.bajo_minimo ? (
          <Badge tone="accent">Bajo mínimo</Badge>
        ) : (
          <Badge tone="success">OK</Badge>
        ),
    },
    {
      key: "acciones",
      header: "Acciones",
      render: (x) => (
        <Link
          to={`/inventario/${tipo}/${x.id}`}
          className="rounded-md px-3 py-2 text-sm font-medium text-navy-700 hover:bg-surface-muted md:px-2 md:py-1 md:text-xs"
        >
          Ver y cargar movimientos
        </Link>
      ),
    },
  ];

  const bajos = data?.filter((x) => x.bajo_minimo).length ?? 0;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          aria-label="Buscar"
          placeholder={tipo === "producto" ? "Buscar producto…" : "Buscar insumo…"}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={`${CAMPO} flex-1`}
        />
        <label className="flex items-center gap-2 text-sm text-navy-700">
          <input type="checkbox" checked={soloBajo} onChange={(e) => setSoloBajo(e.target.checked)} />
          Solo bajo mínimo
        </label>
      </div>
      {!soloBajo && bajos > 0 && (
        <p className="rounded-lg bg-accent-100 px-3 py-2 text-sm text-navy-900">
          ⚠ {bajos} {bajos === 1 ? "ítem está" : "ítems están"} por debajo del stock mínimo.
        </p>
      )}
      {isError && <p role="alert" className={ERROR}>No pudimos cargar el inventario.</p>}
      <DataTable
        columns={columnas}
        rows={data}
        getRowId={(x) => x.id}
        loading={isLoading}
        emptyTitle={soloBajo ? "Nada por debajo del mínimo" : "No hay ítems"}
      />
    </>
  );
}

function PorVencer() {
  const [dias, setDias] = useState(7);
  const { data, isLoading, isError } = usePorVencer(dias);

  const columnas: Column<LotePorVencer>[] = [
    {
      key: "producto",
      header: "Producto",
      render: (l) => (
        <Link to={`/inventario/producto/${l.producto_id}`} className="font-medium text-accent-700 hover:underline">
          {l.producto_nombre}
        </Link>
      ),
    },
    { key: "lote", header: "Lote", render: (l) => l.codigo_lote },
    {
      key: "vence",
      header: "Vence",
      render: (l) => (l.vencido ? <Badge tone="danger">Vencido {fecha(l.fecha_vencimiento)}</Badge> : fecha(l.fecha_vencimiento)),
    },
    { key: "stock", header: "Stock", render: (l) => cantidad(l.stock_real) },
  ];

  return (
    <>
      <label className="flex flex-wrap items-center gap-2 text-sm text-navy-700">
        Vencen en los próximos
        <select value={dias} onChange={(e) => setDias(Number(e.target.value))} className={CAMPO}>
          {[3, 7, 15, 30].map((d) => (
            <option key={d} value={d}>
              {d} días
            </option>
          ))}
        </select>
      </label>
      <p className="text-sm text-navy-500">Los vencidos no se venden: dalos de baja con una merma por vencimiento desde el detalle del producto.</p>
      {isError && <p role="alert" className={ERROR}>No pudimos cargar los vencimientos.</p>}
      <DataTable columns={columnas} rows={data} getRowId={(l) => l.id} loading={isLoading} emptyTitle="No hay lotes por vencer" />
    </>
  );
}
