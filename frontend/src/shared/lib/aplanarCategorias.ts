import type { CategoriaNodo } from "@/shared/types/categorias";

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
