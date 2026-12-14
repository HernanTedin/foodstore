import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { productosApi } from "@/shared/api/productosApi";
import type {
  ProductoInput,
  ProductosFiltros,
  RecetaItemInput,
} from "@/shared/types/productos";

export function useProductos(filtros: ProductosFiltros) {
  return useQuery({
    queryKey: ["productos", "listado", filtros],
    queryFn: () => productosApi.listar(filtros),
    placeholderData: keepPreviousData,
  });
}

/** Detalle de un producto (con receta). Solo pide datos si hay un id. */
export function useProductoDetalle(id: number | undefined) {
  return useQuery({
    queryKey: ["productos", "detalle", id],
    queryFn: () => productosApi.detalle(id as number),
    enabled: id !== undefined,
  });
}

export function useProductosMutations() {
  const queryClient = useQueryClient();
  // Refresca la lista y el detalle: las dos claves empiezan con 'productos'.
  const refrescar = () =>
    queryClient.invalidateQueries({ queryKey: ["productos"] });

  const guardar = useMutation({
    mutationFn: (v: { id?: number; datos: ProductoInput }) =>
      v.id === undefined
        ? productosApi.crear(v.datos)
        : productosApi.actualizar(v.id, v.datos),
    onSuccess: refrescar,
  });

  const cambiarDisponibilidad = useMutation({
    mutationFn: (v: { id: number; disponible: boolean }) =>
      productosApi.cambiarDisponibilidad(v.id, v.disponible),
    onSuccess: refrescar,
  });

  const darDeBaja = useMutation({
    mutationFn: (id: number) => productosApi.darDeBaja(id),
    onSuccess: refrescar,
  });

  const reactivar = useMutation({
    mutationFn: (id: number) => productosApi.reactivar(id),
    onSuccess: refrescar,
  });

  const subirImagen = useMutation({
    mutationFn: (v: { id: number; archivo: File }) =>
      productosApi.subirImagen(v.id, v.archivo),
    onSuccess: refrescar,
  });

  const guardarReceta = useMutation({
    mutationFn: (v: { id: number; items: RecetaItemInput[] }) =>
      productosApi.guardarReceta(v.id, v.items),
    onSuccess: refrescar,
  });

  return {
    guardar,
    cambiarDisponibilidad,
    darDeBaja, reactivar,
    subirImagen,
    guardarReceta,
  };
}
