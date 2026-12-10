import { useState } from "react";

import { Input } from "@/shared/ui/Input";
import { Modal } from "@/shared/ui/Modal";

import type { OrdenProduccion } from "../types/produccion";

interface Props {
  orden: OrdenProduccion;
  accion: "completar" | "cancelar";
  enviando: boolean;
  onConfirmar: (datos: { motivo?: string; lote?: { codigo_lote: string; fecha_vencimiento: string } | null }) => void;
  onClose: () => void;
}

/** Completar (con lote opcional si es un producto) o cancelar (con motivo) una orden. */
export function AccionOrdenModal({ orden, accion, enviando, onConfirmar, onClose }: Props) {
  const [motivo, setMotivo] = useState("");
  const [conLote, setConLote] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [vence, setVence] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cancelar = accion === "cancelar";

  function confirmar() {
    if (cancelar) {
      if (motivo.trim().length < 3) return setError("Escribí el motivo (al menos 3 letras).");
      return onConfirmar({ motivo: motivo.trim() });
    }
    if (conLote && (!codigo.trim() || !vence)) return setError("Completá el código y el vencimiento del lote.");
    onConfirmar({ lote: conLote ? { codigo_lote: codigo.trim(), fecha_vencimiento: vence } : null });
  }

  return (
    <Modal
      open
      title={`${cancelar ? "Cancelar" : "Completar"} la orden #${orden.id}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={enviando} className="h-10 rounded-lg border border-surface-border bg-surface px-4 text-sm text-navy-900 hover:bg-surface-muted disabled:opacity-60">
            Volver
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={enviando}
            className={`h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-60 ${cancelar ? "bg-danger-600 hover:bg-red-700" : "bg-accent-600 hover:bg-accent-700"}`}
          >
            {enviando ? "Procesando…" : cancelar ? "Cancelar orden" : "Completar"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {cancelar ? (
          <>
            <p>Los insumos reservados vuelven a quedar disponibles.</p>
            <Input label="Motivo" value={motivo} maxLength={200} onChange={(e) => { setMotivo(e.target.value); setError(null); }} />
          </>
        ) : (
          <>
            <p>
              Se descuentan los insumos y entran {Number(orden.cantidad_a_producir).toLocaleString("es-AR")} de {orden.nombre} al stock.
            </p>
            {orden.es_producto && (
              <>
                <label className="flex items-center gap-2 text-sm text-navy-700">
                  <input type="checkbox" checked={conLote} onChange={(e) => setConLote(e.target.checked)} />
                  Registrar como lote con vencimiento
                </label>
                {conLote && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="Código de lote" value={codigo} maxLength={50} onChange={(e) => setCodigo(e.target.value)} />
                    <Input label="Vence el" type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
                  </div>
                )}
              </>
            )}
          </>
        )}
        {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      </div>
    </Modal>
  );
}
