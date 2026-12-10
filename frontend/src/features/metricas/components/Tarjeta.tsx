import type { ReactNode } from "react";

/** Contenedor de cada bloque del panel. */
export function Tarjeta({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-surface-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-navy-900">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

/** Un número destacado (sin gráfico: un solo dato se lee mejor así). */
export function Kpi({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-surface-border bg-surface p-4">
      <p className="text-sm text-navy-500">{etiqueta}</p>
      <p className="text-2xl font-bold text-navy-900 tabular-nums">{valor}</p>
      {detalle && <p className="text-xs text-navy-500">{detalle}</p>}
    </div>
  );
}
