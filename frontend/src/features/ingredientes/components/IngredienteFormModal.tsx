import { useState } from "react";

import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";

import { useIngredientesMutations } from "@/shared/hooks/useIngredientes";
import type { IngredienteAdmin } from "@/shared/types/ingredientes";

interface Props {
  /** null = crear uno nuevo; con datos = editar. */
  ingrediente: IngredienteAdmin | null;
  onClose: () => void;
}

export function IngredienteFormModal({ ingrediente, onClose }: Props) {
  const { guardar } = useIngredientesMutations();
  const [nombre, setNombre] = useState(ingrediente?.nombre ?? "");
  const [stockMinimo, setStockMinimo] = useState(
    ingrediente?.stock_minimo.toString() ?? "0",
  );
  const [esAlergeno, setEsAlergeno] = useState(
    ingrediente?.es_alergeno ?? false,
  );
  const [esElaborado, setEsElaborado] = useState(
    ingrediente?.es_elaborado ?? false,
  );
  const [error, setError] = useState<string | null>(null);

  function enviar() {
    const stock = Number(stockMinimo);
    if (!nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError("El stock mínimo tiene que ser un número entero, 0 o mayor.");
      return;
    }
    setError(null);
    guardar.mutate(
      {
        id: ingrediente?.id,
        datos: {
          nombre: nombre.trim(),
          es_alergeno: esAlergeno,
          es_elaborado: esElaborado,
          stock_minimo: stock,
        },
      },
      { onSuccess: onClose, onError: (e) => setError(mensajeError(e)) },
    );
  }

  return (
    <EntityFormModal
      open
      mode={ingrediente ? "edicion" : "alta"}
      entityName="ingrediente"
      submitting={guardar.isPending}
      error={error}
      onClose={onClose}
      onSubmit={enviar}
    >
      <Input
        label="Nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
      />
      <Input
        label="Stock mínimo"
        type="number"
        min={0}
        value={stockMinimo}
        onChange={(e) => setStockMinimo(e.target.value)}
        hint="Por debajo de este valor se avisa que hay que reponer."
      />
      <label className="flex items-center gap-2 text-sm text-navy-700">
        <input
          type="checkbox"
          checked={esAlergeno}
          onChange={(e) => setEsAlergeno(e.target.checked)}
        />
        Es alérgeno
      </label>
      <label className="flex items-center gap-2 text-sm text-navy-700">
        <input
          type="checkbox"
          checked={esElaborado}
          onChange={(e) => setEsElaborado(e.target.checked)}
        />
        Es elaborado (se prepara a partir de otros ingredientes)
      </label>
    </EntityFormModal>
  );
}
