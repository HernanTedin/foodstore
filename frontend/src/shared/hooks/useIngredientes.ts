import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { ingredientesApi } from "@/shared/api/ingredientesApi";
import type {
  IngredienteInput,
  IngredientesFiltros,
} from "@/shared/types/ingredientes";

export function useIngredientes(filtros: IngredientesFiltros) {
  return useQuery({
    queryKey: ["ingredientes", filtros],
    queryFn: () => ingredientesApi.listar(filtros),
    placeholderData: keepPreviousData,
  });
}

export function useIngredientesMutations() {
  const queryClient = useQueryClient();
  const refrescar = () =>
    queryClient.invalidateQueries({ queryKey: ["ingredientes"] });

  const guardar = useMutation({
    mutationFn: (v: { id?: number; datos: IngredienteInput }) =>
      v.id === undefined
        ? ingredientesApi.crear(v.datos)
        : ingredientesApi.actualizar(v.id, v.datos),
    onSuccess: refrescar,
  });

  const darDeBaja = useMutation({
    mutationFn: (id: number) => ingredientesApi.darDeBaja(id),
    onSuccess: refrescar,
  });

  const reactivar = useMutation({
    mutationFn: (id: number) => ingredientesApi.reactivar(id),
    onSuccess: refrescar,
  });

  return { guardar, darDeBaja, reactivar };
}
