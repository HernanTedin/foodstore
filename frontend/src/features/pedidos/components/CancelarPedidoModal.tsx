import { useState } from "react";

import { Modal } from "@/shared/ui/Modal";

interface Props {
  pedidoId: number;
  enviando: boolean;
  onConfirmar: (motivo: string) => void;
  onClose: () => void;
}

/** Cancelar exige un motivo (RN-05), por eso no alcanza con el modal de confirmación común. */
export function CancelarPedidoModal({ pedidoId, enviando, onConfirmar, onClose }: Props) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  function confirmar() {
    if (motivo.trim().length < 3) {
      setError("Contanos brevemente el motivo (al menos 3 letras).");
      return;
    }
    onConfirmar(motivo.trim());
  }

  return (
    <Modal
      open
      title={`Cancelar el pedido #${pedidoId}`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={enviando}
            className="h-10 rounded-lg border border-surface-border bg-surface px-4 text-sm text-navy-900 hover:bg-surface-muted disabled:opacity-60"
          >
            Volver
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={enviando}
            className="h-10 rounded-lg bg-danger-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {enviando ? "Cancelando…" : "Cancelar pedido"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <p>Esta acción no se puede deshacer.</p>
        <label htmlFor="motivo" className="font-medium text-navy-900">
          Motivo
        </label>
        <textarea
          id="motivo"
          rows={3}
          maxLength={300}
          value={motivo}
          onChange={(e) => {
            setMotivo(e.target.value);
            setError(null);
          }}
          aria-invalid={Boolean(error) || undefined}
          className="rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-navy-900 focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none"
        />
        {error && (
          <p role="alert" className="text-xs text-danger-600">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
