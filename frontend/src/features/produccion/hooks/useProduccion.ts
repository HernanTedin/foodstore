import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { produccionApi } from "../api/produccionApi";
import type { EstadoOrden, OrdenInput } from "../types/produccion";

export function useOrdenes(page: number, estado: EstadoOrden | "") {
  return useQuery({
    queryKey: ["produccion", page, estado],
    queryFn: () => produccionApi.listar(page, estado),
    placeholderData: keepPreviousData,
  });
}

export function useProduccionMutations() {
  const queryClient = useQueryClient();
  // Cada acción mueve stock: se refresca también el inventario y los productos.
  const refrescar = () =>
    Promise.all(["produccion", "inventario", "productos"].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  return {
    planificar: useMutation({ mutationFn: (d: OrdenInput) => produccionApi.planificar(d), onSuccess: refrescar }),
    iniciar: useMutation({ mutationFn: (id: number) => produccionApi.iniciar(id), onSuccess: refrescar }),
    completar: useMutation({
      mutationFn: (v: { id: number; lote: { codigo_lote: string; fecha_vencimiento: string } | null }) =>
        produccionApi.completar(v.id, v.lote),
      onSuccess: refrescar,
    }),
    cancelar: useMutation({
      mutationFn: (v: { id: number; motivo: string }) => produccionApi.cancelar(v.id, v.motivo),
      onSuccess: refrescar,
    }),
  };
}

export function useOpcionesProduccion(tipo: "producto" | "ingrediente") {
  return useQuery({ queryKey: ["produccion", "opciones", tipo], queryFn: () => produccionApi.opciones(tipo) });
}
