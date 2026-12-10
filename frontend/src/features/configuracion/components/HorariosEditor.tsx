import { useState } from "react";

import { mensajeError } from "@/shared/lib/mensajeError";

import { useConfigMutations } from "../hooks/useLocal";
import type { Franja } from "../types/configuracion";
import { BOTON_PRIMARIO, CAMPO, DIAS, ERROR, TARJETA, hhmm } from "./estilos";
import { useResultado } from "./useResultado";

interface Fila {
  apertura: string;
  cierre: string;
  activo: boolean;
}

/** Franjas por día. Al guardar se reemplazan todas (PUT /config/horarios). */
export function HorariosEditor({ franjas }: { franjas: Franja[] }) {
  const { guardarHorarios } = useConfigMutations();
  const resultado = useResultado("horarios");
  const [dias, setDias] = useState<Fila[][]>(() =>
    DIAS.map((_, d) =>
      franjas
        .filter((f) => f.dia_semana === d)
        .map((f) => ({ apertura: hhmm(f.hora_apertura), cierre: hhmm(f.hora_cierre), activo: f.activo })),
    ),
  );
  const [error, setError] = useState<string | null>(null);

  function cambiar(dia: number, i: number, cambios: Partial<Fila>) {
    setDias((ds) => ds.map((filas, d) => (d !== dia ? filas : filas.map((f, j) => (j === i ? { ...f, ...cambios } : f)))));
  }
  const agregar = (dia: number) =>
    setDias((ds) => ds.map((filas, d) => (d === dia ? [...filas, { apertura: "19:00", cierre: "23:00", activo: true }] : filas)));
  const quitar = (dia: number, i: number) =>
    setDias((ds) => ds.map((filas, d) => (d === dia ? filas.filter((_, j) => j !== i) : filas)));
  const copiarATodos = (dia: number) => setDias((ds) => ds.map(() => ds[dia].map((f) => ({ ...f }))));

  function guardar() {
    for (const [d, filas] of dias.entries()) {
      for (const f of filas) {
        if (!f.apertura || !f.cierre) return setError(`${DIAS[d]}: completá las dos horas.`);
        if (f.cierre <= f.apertura)
          return setError(`${DIAS[d]}: el cierre (${f.cierre}) tiene que ser después de la apertura (${f.apertura}). Para cerrar a medianoche usá 23:59.`);
      }
    }
    setError(null);
    const payload: Franja[] = dias.flatMap((filas, d) =>
      filas.map((f) => ({ dia_semana: d, hora_apertura: `${f.apertura}:00`, hora_cierre: `${f.cierre}:00`, activo: f.activo })),
    );
    guardarHorarios.mutate(payload, {
      onSuccess: () => resultado(true, "Horarios guardados", "Los nuevos horarios ya se aplican a los pedidos."),
      onError: (e) => resultado(false, "No se pudieron guardar los horarios", mensajeError(e)),
    });
  }

  return (
    <section className={TARJETA}>
      <div>
        <h2 className="font-semibold text-navy-900">Horarios de atención</h2>
        <p className="text-sm text-navy-500">
          Un día puede tener varias franjas (por ejemplo, mediodía y noche). Un día sin franjas está cerrado.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-surface-border">
        {DIAS.map((nombre, d) => (
          <li key={nombre} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
            <div className="flex items-center justify-between sm:w-32 sm:flex-col sm:items-start">
              <span className="font-medium text-navy-900">{nombre}</span>
              {dias[d].length === 0 && <span className="text-sm text-navy-500">Cerrado</span>}
            </div>
            <div className="flex flex-1 flex-col gap-2">
              {dias[d].map((f, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <input type="time" aria-label={`${nombre}: apertura`} value={f.apertura} onChange={(e) => cambiar(d, i, { apertura: e.target.value })} className={CAMPO} />
                  <span className="text-navy-500">a</span>
                  <input type="time" aria-label={`${nombre}: cierre`} value={f.cierre} onChange={(e) => cambiar(d, i, { cierre: e.target.value })} className={CAMPO} />
                  <label className="flex items-center gap-1.5 text-sm text-navy-700">
                    <input type="checkbox" checked={f.activo} onChange={(e) => cambiar(d, i, { activo: e.target.checked })} />
                    Activa
                  </label>
                  <button type="button" onClick={() => quitar(d, i)} className="rounded-md px-3 py-2 text-sm font-medium text-danger-600 hover:bg-surface-muted">
                    Quitar
                  </button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => agregar(d)} className="rounded-md px-2 py-1 text-sm font-medium text-accent-700 hover:bg-surface-muted">
                  + Agregar franja
                </button>
                {d === 0 && dias[0].length > 0 && (
                  <button type="button" onClick={() => copiarATodos(0)} className="rounded-md px-2 py-1 text-sm font-medium text-navy-700 hover:bg-surface-muted">
                    Copiar el lunes a todos los días
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className={ERROR}>{error}</p>}
      <button type="button" onClick={guardar} disabled={guardarHorarios.isPending} className={`${BOTON_PRIMARIO} self-start`}>
        {guardarHorarios.isPending ? "Guardando…" : "Guardar horarios"}
      </button>
    </section>
  );
}
