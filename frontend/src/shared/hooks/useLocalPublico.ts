import { useQuery } from "@tanstack/react-query";

import { localApi } from "@/shared/api/localApi";

/** Nombre y dirección del local (y si está abierto). */
export function useEstadoLocal() {
  return useQuery({
    queryKey: ["config", "estado-local"],
    queryFn: localApi.estadoLocal,
    staleTime: 60_000,
  });
}

/** Horarios de atención. Cambian poco: se guardan un rato. */
export function useHorarios() {
  return useQuery({
    queryKey: ["config", "horarios"],
    queryFn: localApi.horarios,
    staleTime: 10 * 60_000,
  });
}
