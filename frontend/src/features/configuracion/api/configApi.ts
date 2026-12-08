import { api } from "@/shared/api/axiosInstance";

import type { EstadoLocalPublico, Franja } from "../types/configuracion";

/** Lecturas públicas de la configuración (no exigen sesión). */
export const configApi = {
  async estadoLocal(): Promise<EstadoLocalPublico> {
    const { data } = await api.get<EstadoLocalPublico>("/config/estado-local");
    return data;
  },

  async horarios(): Promise<Franja[]> {
    const { data } = await api.get<Franja[]>("/config/horarios");
    return data;
  },
};
