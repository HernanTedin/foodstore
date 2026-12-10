import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatearPrecio } from "@/shared/lib/format";

import { COLOR_EJE, COLOR_GRILLA, COLOR_SERIE, diaCorto, pesosCompacto } from "../lib";
import type { PuntoVentas } from "../types/metricas";

/** Ingresos por día: una sola serie, sin leyenda; el detalle aparece al pasar el dedo o el mouse. */
export function VentasChart({ datos }: { datos: PuntoVentas[] }) {
  const serie = datos.map((d) => ({ fecha: d.fecha, ingresos: Number(d.ingresos), pagos: d.pagos }));
  const total = serie.reduce((s, d) => s + d.ingresos, 0);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-navy-500">
        Total del período: <span className="font-semibold text-navy-900">{formatearPrecio(total)}</span>
      </p>
      <div className="h-56 w-full" role="img" aria-label={`Ingresos por día. Total ${formatearPrecio(total)}.`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={COLOR_GRILLA} vertical={false} />
            <XAxis dataKey="fecha" tickFormatter={diaCorto} tick={{ fill: COLOR_EJE, fontSize: 12 }} tickLine={false} axisLine={{ stroke: COLOR_GRILLA }} minTickGap={24} />
            <YAxis tickFormatter={pesosCompacto} tick={{ fill: COLOR_EJE, fontSize: 12 }} tickLine={false} axisLine={false} width={64} />
            <Tooltip
              cursor={{ stroke: COLOR_EJE, strokeDasharray: "3 3" }}
              labelFormatter={(l) => diaCorto(String(l))}
              formatter={(v, _n, item) => [`${formatearPrecio(Number(v))} · ${item.payload.pagos} pagos`, "Ingresos"]}
            />
            <Area type="monotone" dataKey="ingresos" stroke={COLOR_SERIE} strokeWidth={2} fill={COLOR_SERIE} fillOpacity={0.12} activeDot={{ r: 5 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-accent-700">Ver como tabla</summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-navy-500">
            <tr>
              <th className="py-1 font-medium">Día</th>
              <th className="py-1 font-medium">Pagos</th>
              <th className="py-1 text-right font-medium">Ingresos</th>
            </tr>
          </thead>
          <tbody>
            {serie
              .filter((d) => d.pagos > 0)
              .map((d) => (
                <tr key={d.fecha} className="border-t border-surface-border">
                  <td className="py-1">{diaCorto(d.fecha)}</td>
                  <td className="py-1">{d.pagos}</td>
                  <td className="py-1 text-right tabular-nums">{formatearPrecio(d.ingresos)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
