import { useState } from "react";

import { useInventario } from "@/features/inventario/hooks/useInventario";
import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";

import { useProduccionMutations } from "../hooks/useProduccion";
import type { OrdenProduccion } from "../types/produccion";

const CAMPO =
  "h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm text-navy-900 focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none";

interface Props {
  onClose: () => void;
  onCreada: (orden: OrdenProduccion) => void;
}

/** Planificar una orden: reserva los insumos de la receta × cantidad. */
export function NuevaOrdenModal({ onClose, onCreada }: Props) {
  const { planificar } = useProduccionMutations();
  const [que, setQue] = useState<"producto" | "ingrediente">("producto");
  const [id, setId] = useState("");
  const [cant, setCant] = useState("");
  const [error, setError] = useState<string | null>(null);
  const productos = useInventario("producto", "", false);
  const insumos = useInventario("ingrediente", "", false);
  const opciones = que === "producto" ? (productos.data ?? []) : (insumos.data ?? []).filter((i) => i.es_elaborado);

  function enviar() {
    const n = Number(cant.replace(",", "."));
    if (!id) return setError(que === "producto" ? "Elegí el producto." : "Elegí el insumo elaborado.");
    if (!(n > 0)) return setError("La cantidad tiene que ser mayor a 0.");
    setError(null);
    planificar.mutate(
      {
        producto_id: que === "producto" ? Number(id) : null,
        ingrediente_id: que === "ingrediente" ? Number(id) : null,
        cantidad_a_producir: n,
      },
      { onSuccess: onCreada, onError: (e) => setError(mensajeError(e)) },
    );
  }

  return (
    <EntityFormModal open mode="alta" entityName="orden de producción" submitting={planificar.isPending} error={error} onClose={onClose} onSubmit={enviar}>
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-1 font-medium text-navy-900">¿Qué vas a producir?</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="que" checked={que === "producto"} onChange={() => { setQue("producto"); setId(""); }} />
          Un producto del menú
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="que" checked={que === "ingrediente"} onChange={() => { setQue("ingrediente"); setId(""); }} />
          Un insumo elaborado (por ejemplo, una salsa)
        </label>
      </fieldset>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-navy-900">
        {que === "producto" ? "Producto" : "Insumo elaborado"}
        <select value={id} onChange={(e) => setId(e.target.value)} className={CAMPO}>
          <option value="">Elegí…</option>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre}
            </option>
          ))}
        </select>
        {que === "ingrediente" && opciones.length === 0 && (
          <span className="text-xs font-normal text-navy-500">No hay insumos marcados como elaborados.</span>
        )}
      </label>
      <Input label="Cantidad a producir" inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} />
      <p className="text-xs text-navy-500">
        Al planificar se reservan los insumos de la receta. Si alguno no alcanza, te decimos cuál y cuánto falta.
      </p>
    </EntityFormModal>
  );
}
