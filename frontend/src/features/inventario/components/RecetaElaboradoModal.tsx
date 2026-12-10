import { useState } from "react";
import { useNavigate } from "react-router";

import { useIngredientes } from "@/features/ingredientes/hooks/useIngredientes";
import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";

import { useInventarioMutations } from "../hooks/useInventario";
import type { ComponenteReceta } from "../types/inventario";
import { CAMPO } from "./estilos";

const UNIDADES = ["UN", "G", "KG", "ML", "L"];

interface Props {
  id: number;
  nombre: string;
  receta: ComponenteReceta[];
  onClose: () => void;
}

/** Receta de un ingrediente elaborado (por ejemplo, la salsa base). RN-11: sin ciclos. */
export function RecetaElaboradoModal({ id, nombre, receta, onClose }: Props) {
  const navigate = useNavigate();
  const { guardarReceta } = useInventarioMutations();
  const { data: ingredientes } = useIngredientes({ page: 1, size: 100, search: "", alergeno: "", estado: "activos" });
  const [filas, setFilas] = useState(
    receta.map((r) => ({ id: String(r.componente_id), cant: String(Number(r.cantidad_requerida)), unidad: r.unidad_medida })),
  );
  const [error, setError] = useState<string | null>(null);

  const cambiar = (i: number, c: Partial<(typeof filas)[number]>) =>
    setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, ...c } : f)));

  function enviar() {
    if (filas.some((f) => !f.id || !(Number(f.cant) > 0))) return setError("Completá cada componente con una cantidad mayor a 0.");
    setError(null);
    guardarReceta.mutate(
      {
        id,
        items: filas.map((f) => ({ componente_id: Number(f.id), cantidad_requerida: Number(f.cant), unidad_medida: f.unidad })),
      },
      {
        onSuccess: () =>
          navigate("/success", {
            state: { title: "Receta guardada", message: `La receta de ${nombre} se guardó.`, to: `/inventario/ingrediente/${id}`, cta: "Volver al detalle" },
          }),
        onError: (e) => setError(mensajeError(e)),
      },
    );
  }

  return (
    <EntityFormModal open wide mode="edicion" entityName={`receta · ${nombre}`} submitting={guardarReceta.isPending} error={error} onClose={onClose} onSubmit={enviar}>
      <p className="text-sm text-navy-500">Lo que hace falta para producir 1 unidad de {nombre}.</p>
      {filas.length === 0 && <p className="text-sm text-navy-500">Todavía no tiene componentes.</p>}
      {filas.map((f, i) => (
        <div key={i} className="grid grid-cols-[1fr_5rem_5rem] items-center gap-2 sm:grid-cols-[1fr_6rem_5rem_auto]">
          <select aria-label="Componente" value={f.id} onChange={(e) => cambiar(i, { id: e.target.value })} className={`${CAMPO} col-span-3 sm:col-span-1`}>
            <option value="">Elegí un ingrediente…</option>
            {ingredientes?.items
              .filter((x) => x.id !== id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
          </select>
          <input aria-label="Cantidad" inputMode="decimal" value={f.cant} onChange={(e) => cambiar(i, { cant: e.target.value })} className={CAMPO} />
          <select aria-label="Unidad" value={f.unidad} onChange={(e) => cambiar(i, { unidad: e.target.value })} className={CAMPO}>
            {UNIDADES.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
          <button type="button" onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))} className="rounded-md px-2 py-2 text-sm font-medium text-danger-600 hover:bg-surface-muted">
            Quitar
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setFilas((fs) => [...fs, { id: "", cant: "1", unidad: "UN" }])} className="self-start rounded-md px-2 py-1 text-sm font-medium text-accent-700 hover:bg-surface-muted">
        + Agregar componente
      </button>
    </EntityFormModal>
  );
}
