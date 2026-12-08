import { useQuery } from "@tanstack/react-query";

import { configApi } from "../api/configApi";

/** Nombre y dirección del local (y si está abierto). */
export function useEstadoLocal() {
  return useQuery({
    queryKey: ["config", "estado-local"],
    queryFn: configApi.estadoLocal,
    staleTime: 60_000,
  });
}

/** Horarios de atención. Cambian poco: se guardan un rato. */
export function useHorarios() {
  return useQuery({
    queryKey: ["config", "horarios"],
    queryFn: configApi.horarios,
    staleTime: 10 * 60_000,
  });
}
