import { useState } from "react";

import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";

import {
  useArbolCategorias,
  useCategoriasMutations,
} from "../hooks/useCategorias";
import type { CategoriaAdmin, CategoriaNodo } from "../types/categorias";

interface Props {
  /** null = crear una nueva; con datos = editar. */
  categoria: CategoriaAdmin | null;
  onClose: () => void;
}

/** Convierte el árbol en una lista con sangría. Salta la categoría excluida y todo lo que cuelga de ella. */
export function aplanar(
  nodos: CategoriaNodo[],
  excluirId?: number,
  nivel = 0,
): { id: number; etiqueta: string }[] {
  return nodos.flatMap((n) =>
    n.id === excluirId
      ? []
      : [
          { id: n.id, etiqueta: `${"— ".repeat(nivel)}${n.nombre}` },
          ...aplanar(n.hijos, excluirId, nivel + 1),
        ],
  );
}

export function CategoriaFormModal({ categoria, onClose }: Props) {
  const { guardar } = useCategoriasMutations();
  const { data: arbol } = useArbolCategorias();
  const [nombre, setNombre] = useState(categoria?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(categoria?.descripcion ?? "");
  const [parentId, setParentId] = useState(
    categoria?.parent_id?.toString() ?? "",
  );
  const [error, setError] = useState<string | null>(null);

  const opciones = aplanar(arbol ?? [], categoria?.id);

  function enviar() {
    if (!nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    setError(null);
    guardar.mutate(
      {
        id: categoria?.id,
        datos: {
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          parent_id: parentId ? Number(parentId) : null,
        },
      },
      { onSuccess: onClose, onError: (e) => setError(mensajeError(e)) },
    );
  }

  return (
    <EntityFormModal
      open
      mode={categoria ? "edicion" : "alta"}
      entityName="categoría"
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
        label="Descripción"
        value={descripcion}
        onChange={(e) => setDescripcion(e.target.value)}
      />
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="categoria-padre"
          className="text-sm font-medium text-navy-900"
        >
          Categoría padre
        </label>
        <select
          id="categoria-padre"
          value={parentId}
          onChange={(e) => setParentId(e.target.value)}
          className="h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm"
        >
          <option value="">Ninguna (categoría principal)</option>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>
              {o.etiqueta}
            </option>
          ))}
        </select>
      </div>
    </EntityFormModal>
  );
}
