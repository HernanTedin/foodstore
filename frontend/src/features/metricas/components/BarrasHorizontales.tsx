import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { COLOR_EJE, COLOR_GRILLA, COLOR_SERIE } from "../lib";

interface Fila {
  etiqueta: string;
  valor: number;
  detalle?: string;
}

/**
 * Ranking en barras horizontales (los nombres largos entran mejor que en columnas).
 * Una sola serie y un solo color; el valor va al final de cada barra.
 */
export function BarrasHorizontales({ filas, unidad, descripcion }: { filas: Fila[]; unidad: string; descripcion: string }) {
  const alto = Math.max(120, filas.length * 40);
  return (
    <div style={{ height: alto }} className="w-full" role="img" aria-label={descripcion}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={filas} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }} barCategoryGap={8}>
          <CartesianGrid stroke={COLOR_GRILLA} horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fill: COLOR_EJE, fontSize: 12 }} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="etiqueta" width={110} tick={{ fill: COLOR_EJE, fontSize: 12 }} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: COLOR_GRILLA, opacity: 0.5 }} formatter={(v, _n, item) => [item.payload.detalle ?? `${v} ${unidad}`, ""]} separator="" />
          <Bar dataKey="valor" fill={COLOR_SERIE} radius={[0, 4, 4, 0]} maxBarSize={24}>
            <LabelList dataKey="valor" position="right" fill="#334155" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
