import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { inventarioApi } from "../api/inventarioApi";
import type { ComponenteReceta, MovimientoInput, TipoItem } from "../types/inventario";

export function useInventario(tipo: TipoItem, search: string, soloBajoMinimo: boolean) {
  return useQuery({
    queryKey: ["inventario", "listado", tipo, search, soloBajoMinimo],
    queryFn: () => inventarioApi.listar(tipo, search, soloBajoMinimo),
    placeholderData: keepPreviousData,
  });
}

export function usePorVencer(dias: number) {
  return useQuery({
    queryKey: ["inventario", "por-vencer", dias],
    queryFn: () => inventarioApi.porVencer(dias),
  });
}

export function useStock(tipo: TipoItem, id: number) {
  return useQuery({ queryKey: ["inventario", "stock", tipo, id], queryFn: () => inventarioApi.stock(tipo, id) });
}

export function useMovimientos(tipo: TipoItem, id: number, page: number) {
  return useQuery({
    queryKey: ["inventario", "movimientos", tipo, id, page],
    queryFn: () => inventarioApi.movimientos(tipo, id, page),
    placeholderData: keepPreviousData,
  });
}

export function useLotes(productoId: number, habilitado: boolean) {
  return useQuery({
    queryKey: ["inventario", "lotes", productoId],
    queryFn: () => inventarioApi.lotes(productoId),
    enabled: habilitado,
  });
}

export function useRecetaElaborado(id: number, habilitado = true) {
  return useQuery({
    queryKey: ["inventario", "receta", id],
    queryFn: () => inventarioApi.recetaElaborado(id),
    enabled: habilitado,
  });
}

export function useInventarioMutations() {
  const queryClient = useQueryClient();
  // El stock afecta al inventario, a los productos (catálogo) y a la producción.
  const refrescar = () =>
    Promise.all(
      ["inventario", "productos", "produccion"].map((k) => queryClient.invalidateQueries({ queryKey: [k] })),
    );
  return {
    registrar: useMutation({
      mutationFn: (v: { tipo: TipoItem; id: number; datos: MovimientoInput }) =>
        inventarioApi.registrar(v.tipo, v.id, v.datos),
      onSuccess: refrescar,
    }),
    guardarReceta: useMutation({
      mutationFn: (v: { id: number; items: ComponenteReceta[] }) => inventarioApi.guardarRecetaElaborado(v.id, v.items),
      onSuccess: refrescar,
    }),
  };
}
