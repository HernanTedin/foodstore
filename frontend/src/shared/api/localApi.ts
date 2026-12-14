import { api } from "@/shared/api/axiosInstance";
import type { EstadoLocalPublico, Franja } from "@/shared/types/local";

/** Lecturas públicas de la configuración del local (no exigen sesión). */
export const localApi = {
  async estadoLocal(): Promise<EstadoLocalPublico> {
    const { data } = await api.get<EstadoLocalPublico>("/config/estado-local");
    return data;
  },

  async horarios(): Promise<Franja[]> {
    const { data } = await api.get<Franja[]>("/config/horarios");
    return data;
  },
};
