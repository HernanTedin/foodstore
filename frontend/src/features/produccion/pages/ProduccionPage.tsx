import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { Paginacion } from "@/shared/components/Paginacion";
import { Skeleton } from "@/shared/components/Skeleton";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Badge } from "@/shared/ui/Badge";
import { useUiStore } from "@/store/uiStore";

import { AccionOrdenModal } from "../components/AccionOrdenModal";
import { NuevaOrdenModal } from "../components/NuevaOrdenModal";
import { useOrdenes, useProduccionMutations } from "../hooks/useProduccion";
import type { EstadoOrden, OrdenProduccion } from "../types/produccion";

const ESTADO: Record<EstadoOrden, { label: string; tone: "neutral" | "accent" | "success" | "danger" }> = {
  PLANIFICADA: { label: "Planificada", tone: "accent" },
  EN_PROCESO: { label: "En proceso", tone: "neutral" },
  COMPLETADA: { label: "Completada", tone: "success" },
  CANCELADA: { label: "Cancelada", tone: "danger" },
};
const BOTON = "h-10 rounded-lg px-4 text-sm font-medium";
const num = (v: string) => Number(v).toLocaleString("es-AR", { maximumFractionDigits: 3 });

/** Órdenes de producción (ADMIN y STOCK): planificar, iniciar, completar y cancelar. */
export default function ProduccionPage() {
  const navigate = useNavigate();
  const openConfirm = useUiStore((s) => s.openConfirm);
  const [page, setPage] = useState(1);
  const [estado, setEstado] = useState<EstadoOrden | "">("");
  const [creando, setCreando] = useState(false);
  const [accion, setAccion] = useState<{ orden: OrdenProduccion; tipo: "completar" | "cancelar" } | null>(null);
  const { data, isLoading, isError } = useOrdenes(page, estado);
  const { iniciar, completar, cancelar } = useProduccionMutations();

  function resultado(ok: boolean, title: string, message: string) {
    navigate(ok ? "/success" : "/error", { state: { title, message, to: "/produccion", cta: "Volver a producción" } });
  }

  function confirmarInicio(o: OrdenProduccion) {
    openConfirm({
      title: `Iniciar la orden #${o.id}`,
      message: `${num(o.cantidad_a_producir)} de ${o.nombre} pasan a "En proceso".`,
      confirmLabel: "Iniciar",
      onConfirm: async () => {
        try {
          await iniciar.mutateAsync(o.id);
          resultado(true, "Orden iniciada", `La orden #${o.id} está en proceso.`);
        } catch (e) {
          resultado(false, "No se pudo iniciar", mensajeError(e));
        }
      },
    });
  }

  function ejecutarAccion(datos: { motivo?: string; lote?: { codigo_lote: string; fecha_vencimiento: string } | null }) {
    if (!accion) return;
    const { orden: o, tipo } = accion;
    const fin = () => setAccion(null);
    if (tipo === "cancelar") {
      cancelar.mutate(
        { id: o.id, motivo: datos.motivo ?? "" },
        {
          onSuccess: () => { fin(); resultado(true, "Orden cancelada", "Los insumos reservados volvieron a quedar disponibles."); },
          onError: (e) => { fin(); resultado(false, "No se pudo cancelar", mensajeError(e)); },
        },
      );
    } else {
      completar.mutate(
        { id: o.id, lote: datos.lote ?? null },
        {
          onSuccess: () => { fin(); resultado(true, "Orden completada", `Entraron ${num(o.cantidad_a_producir)} de ${o.nombre} al stock.`); },
          onError: (e) => { fin(); resultado(false, "No se pudo completar", mensajeError(e)); },
        },
      );
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Producción</h1>
        <button type="button" onClick={() => setCreando(true)} className="h-10 rounded-lg bg-accent-600 px-4 text-sm font-semibold text-white hover:bg-accent-700">
          Nueva orden
        </button>
      </div>

      <div role="group" aria-label="Filtrar por estado" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(["", "PLANIFICADA", "EN_PROCESO", "COMPLETADA", "CANCELADA"] as const).map((e) => (
          <button
            key={e || "todas"}
            type="button"
            aria-pressed={estado === e}
            onClick={() => { setEstado(e); setPage(1); }}
            className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-navy-700 hover:bg-surface aria-pressed:bg-navy-900 aria-pressed:text-white"
          >
            {e ? ESTADO[e].label : "Todas"}
          </button>
        ))}
      </div>

      {isError && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">No pudimos cargar las órdenes.</p>}
      {isLoading && <Skeleton className="h-32 w-full" />}
      {data && data.items.length === 0 && (
        <div className="rounded-xl border border-surface-border bg-surface">
          <EstadoVacio titulo="No hay órdenes" descripcion="Planificá una para producir con los insumos que tenés." />
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {data?.items.map((o) => (
          <li key={o.id} className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-navy-900">#{o.id} · {num(o.cantidad_a_producir)} × {o.nombre}</span>
                  <Badge tone={ESTADO[o.estado].tone}>{ESTADO[o.estado].label}</Badge>
                </div>
                <p className="text-sm text-navy-500">
                  {new Date(o.created_at).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })} ·{" "}
                  <Link to={`/inventario/${o.es_producto ? "producto" : "ingrediente"}/${o.es_producto ? o.producto_id : o.ingrediente_id}`} className="text-accent-700 hover:underline">
                    ver stock
                  </Link>
                </p>
              </div>
            </div>
            {o.insumos.length > 0 && (
              <p className="text-sm text-navy-700">
                <span className="font-medium text-navy-900">Insumos:</span>{" "}
                {o.insumos.map((i) => `${num(i.cantidad)} ${i.nombre}`).join(" · ")}
              </p>
            )}
            {o.motivo_cancelacion && <p className="text-sm text-navy-700">Motivo: {o.motivo_cancelacion}</p>}
            {(o.estado === "PLANIFICADA" || o.estado === "EN_PROCESO") && (
              <div className="flex flex-col gap-2 border-t border-surface-border pt-3 sm:flex-row">
                {o.estado === "PLANIFICADA" ? (
                  <button type="button" onClick={() => confirmarInicio(o)} className={`${BOTON} bg-accent-600 font-semibold text-white hover:bg-accent-700`}>
                    Iniciar
                  </button>
                ) : (
                  <button type="button" onClick={() => setAccion({ orden: o, tipo: "completar" })} className={`${BOTON} bg-accent-600 font-semibold text-white hover:bg-accent-700`}>
                    Completar
                  </button>
                )}
                <button type="button" onClick={() => setAccion({ orden: o, tipo: "cancelar" })} className={`${BOTON} border border-surface-border text-danger-600 hover:bg-surface-muted`}>
                  Cancelar
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {data && (
        <div className="rounded-xl bg-surface">
          <Paginacion page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </div>
      )}

      {creando && (
        <NuevaOrdenModal
          onClose={() => setCreando(false)}
          onCreada={(o) => resultado(true, `Orden #${o.id} planificada`, `Se reservaron los insumos para ${num(o.cantidad_a_producir)} de ${o.nombre}.`)}
        />
      )}
      {accion && (
        <AccionOrdenModal
          orden={accion.orden}
          accion={accion.tipo}
          enviando={completar.isPending || cancelar.isPending}
          onConfirmar={ejecutarAccion}
          onClose={() => setAccion(null)}
        />
      )}
    </div>
  );
}
