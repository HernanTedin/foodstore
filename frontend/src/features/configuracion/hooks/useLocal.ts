import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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

// ------------------------------------------------------ administración (ADMIN)

export function useLocalConfig() {
  return useQuery({ queryKey: ["config", "local"], queryFn: configApi.local });
}

export function useDiasBloqueados() {
  return useQuery({ queryKey: ["config", "dias"], queryFn: configApi.diasBloqueados });
}

export function useZonas() {
  return useQuery({ queryKey: ["config", "zonas"], queryFn: configApi.zonas });
}

/** Todas las escrituras refrescan todo lo de 'config' (incluido el estado del local). */
export function useConfigMutations() {
  const queryClient = useQueryClient();
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ["config"] });
  return {
    guardarLocal: useMutation({ mutationFn: configApi.guardarLocal, onSuccess: refrescar }),
    guardarHorarios: useMutation({ mutationFn: configApi.guardarHorarios, onSuccess: refrescar }),
    bloquearDia: useMutation({ mutationFn: configApi.bloquearDia, onSuccess: refrescar }),
    desbloquearDia: useMutation({ mutationFn: configApi.desbloquearDia, onSuccess: refrescar }),
    guardarZona: useMutation({ mutationFn: configApi.guardarZona, onSuccess: refrescar }),
  };
}
