import { useState } from "react";

import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { mensajeError } from "@/shared/lib/mensajeError";
import { useUiStore } from "@/store/uiStore";

import { useConfigMutations } from "../hooks/useLocal";
import type { DiaBloqueado } from "../types/configuracion";
import { BOTON_PRIMARIO, CAMPO, ERROR, TARJETA, hhmm } from "./estilos";
import { useResultado } from "./useResultado";

function formatearDia(fecha: string): string {
  // Se arma con la hora local para que "2026-12-25" no se corra un día por la zona horaria.
  const [a, m, d] = fecha.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
}

/** Feriados y cierres: todo el día o solo una franja. */
export function DiasBloqueados({ dias }: { dias: DiaBloqueado[] }) {
  const { bloquearDia, desbloquearDia } = useConfigMutations();
  const openConfirm = useUiStore((s) => s.openConfirm);
  const resultado = useResultado("dias");
  const [fecha, setFecha] = useState("");
  const [motivo, setMotivo] = useState("");
  const [todoElDia, setTodoElDia] = useState(true);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [error, setError] = useState<string | null>(null);

  function agregar() {
    if (!fecha) return setError("Elegí la fecha.");
    if (!todoElDia && (!desde || !hasta || hasta <= desde))
      return setError("En un cierre parcial, la hora 'hasta' tiene que ser después de 'desde'.");
    setError(null);
    bloquearDia.mutate(
      {
        fecha,
        motivo: motivo.trim() || null,
        todo_el_dia: todoElDia,
        hora_desde: todoElDia ? null : `${desde}:00`,
        hora_hasta: todoElDia ? null : `${hasta}:00`,
      },
      {
        onSuccess: () => resultado(true, "Cierre agregado", `El local queda cerrado el ${formatearDia(fecha)}.`),
        onError: (e) => resultado(false, "No se pudo agregar el cierre", mensajeError(e)),
      },
    );
  }

  function quitar(d: DiaBloqueado) {
    openConfirm({
      title: "Quitar cierre",
      message: `El local vuelve a abrir en su horario normal el ${formatearDia(d.fecha)}.`,
      confirmLabel: "Quitar",
      tone: "danger",
      onConfirm: async () => {
        try {
          await desbloquearDia.mutateAsync(d.id);
          resultado(true, "Cierre quitado", "El día vuelve a su horario normal.");
        } catch (e) {
          resultado(false, "No se pudo quitar", mensajeError(e));
        }
      },
    });
  }

  return (
    <section className={TARJETA}>
      <div>
        <h2 className="font-semibold text-navy-900">Días cerrados</h2>
        <p className="text-sm text-navy-500">Feriados, vacaciones o cierres por unas horas. Se muestran de hoy en adelante.</p>
      </div>

      {dias.length === 0 ? (
        <EstadoVacio titulo="No hay cierres programados" />
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border">
          {dias.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <p className="font-medium text-navy-900 first-letter:uppercase">{formatearDia(d.fecha)}</p>
                <p className="text-sm text-navy-500">
                  {d.todo_el_dia ? "Todo el día" : `De ${hhmm(d.hora_desde)} a ${hhmm(d.hora_hasta)}`}
                  {d.motivo ? ` · ${d.motivo}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => quitar(d)} className="rounded-md px-3 py-2 text-sm font-medium text-danger-600 hover:bg-surface-muted">
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-3 border-t border-surface-border pt-4">
        <h3 className="text-sm font-semibold text-navy-900">Agregar un cierre</h3>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="flex flex-col gap-1 text-sm font-medium text-navy-900">
            Fecha
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} />
          </label>
          <label className="flex flex-1 flex-col gap-1 text-sm font-medium text-navy-900">
            Motivo (opcional)
            <input value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej: Feriado" className={CAMPO} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-navy-700">
          <input type="checkbox" checked={todoElDia} onChange={(e) => setTodoElDia(e.target.checked)} />
          Cerrado todo el día
        </label>
        {!todoElDia && (
          <div className="flex flex-wrap items-center gap-2">
            <input type="time" aria-label="Cerrado desde" value={desde} onChange={(e) => setDesde(e.target.value)} className={CAMPO} />
            <span className="text-navy-500">a</span>
            <input type="time" aria-label="Cerrado hasta" value={hasta} onChange={(e) => setHasta(e.target.value)} className={CAMPO} />
          </div>
        )}
        {error && <p role="alert" className={ERROR}>{error}</p>}
        <button type="button" onClick={agregar} disabled={bloquearDia.isPending} className={`${BOTON_PRIMARIO} self-start`}>
          {bloquearDia.isPending ? "Agregando…" : "Agregar cierre"}
        </button>
      </div>
    </section>
  );
}
