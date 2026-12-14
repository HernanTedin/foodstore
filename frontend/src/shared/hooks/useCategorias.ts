import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { categoriasApi } from "@/shared/api/categoriasApi";
import type { CategoriaInput, CategoriasFiltros } from "@/shared/types/categorias";

/** Lista plana y paginada para la tabla del admin. */
export function useCategorias(filtros: CategoriasFiltros) {
  return useQuery({
    queryKey: ["categorias", "listado", filtros],
    queryFn: () => categoriasApi.listar(filtros),
    placeholderData: keepPreviousData,
  });
}

/** Árbol completo: sirve para elegir la categoría padre. */
export function useArbolCategorias() {
  return useQuery({
    queryKey: ["categorias", "arbol"],
    queryFn: categoriasApi.arbol,
  });
}

export function useCategoriasMutations() {
  const queryClient = useQueryClient();
  // Refresca la tabla y el árbol: las dos claves empiezan con 'categorias'.
  const refrescar = () =>
    queryClient.invalidateQueries({ queryKey: ["categorias"] });

  const guardar = useMutation({
    mutationFn: (v: { id?: number; datos: CategoriaInput }) =>
      v.id === undefined
        ? categoriasApi.crear(v.datos)
        : categoriasApi.actualizar(v.id, v.datos),
    onSuccess: refrescar,
  });

  const darDeBaja = useMutation({
    mutationFn: (id: number) => categoriasApi.darDeBaja(id),
    onSuccess: refrescar,
  });

  const reactivar = useMutation({
    mutationFn: (id: number) => categoriasApi.reactivar(id),
    onSuccess: refrescar,
  });

  return { guardar, darDeBaja, reactivar };
}
