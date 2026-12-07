import type { ReactNode } from "react";

import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { SkeletonRows } from "@/shared/components/Skeleton";
import { cn } from "@/shared/lib/cn";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  getRowId: (row: T) => string | number;
  loading?: boolean;
  /** Filas dadas de baja: se muestran atenuadas. */
  isInactive?: (row: T) => boolean;
  emptyTitle?: string;
  /** Por ejemplo, la paginación. */
  footer?: ReactNode;
}

/**
 * Tabla genérica: skeleton mientras carga, mensaje si no hay datos
 * y filas inactivas atenuadas. La paginación la resuelve el servidor.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  loading = false,
  isInactive,
  emptyTitle = "No hay registros para mostrar",
  footer,
}: DataTableProps<T>) {
  const vacio = !loading && (rows?.length ?? 0) === 0;

  return (
    <div className="overflow-hidden rounded-xl border border-surface-border bg-surface">
      {/* Celular: cada fila es una tarjeta. */}
      <ul className="divide-y divide-surface-border md:hidden">
        {loading &&
          Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="p-4">
              <div className="h-4 w-2/3 animate-pulse rounded bg-surface-muted" />
              <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-surface-muted" />
            </li>
          ))}
        {!loading &&
          rows?.map((row) => (
            <li
              key={getRowId(row)}
              className={cn(
                "flex flex-col gap-2 p-4",
                isInactive?.(row) && "opacity-60",
              )}
            >
              {columns.map((col) =>
                col.header === "" ? (
                  <div key={col.key}>{col.render(row)}</div>
                ) : col.header === "Acciones" ? (
                  <div
                    key={col.key}
                    className="mt-1 border-t border-surface-border pt-2"
                  >
                    {col.render(row)}
                  </div>
                ) : (
                  <div
                    key={col.key}
                    className="flex items-start justify-between gap-4 text-sm"
                  >
                    <span className="shrink-0 text-xs font-semibold tracking-wide text-navy-500 uppercase">
                      {col.header}
                    </span>
                    <div className="min-w-0 text-right">{col.render(row)}</div>
                  </div>
                ),
              )}
            </li>
          ))}
      </ul>

      {/* Pantalla grande: tabla. */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-muted text-xs font-semibold tracking-wide text-navy-500 uppercase">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn("px-4 py-3", col.className)}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {loading && <SkeletonRows cols={columns.length} />}
            {!loading &&
              rows?.map((row) => (
                <tr
                  key={getRowId(row)}
                  className={cn(isInactive?.(row) && "opacity-60")}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn("px-4 py-3", col.className)}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {vacio && <EstadoVacio titulo={emptyTitle} />}
      {footer}
    </div>
  );
}
