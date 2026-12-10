import { api } from "@/shared/api/axiosInstance";

import type {
  DiaBloqueado,
  DiaBloqueadoInput,
  EstadoLocalPublico,
  Franja,
  LocalConfig,
  Zona,
  ZonaInput,
} from "../types/configuracion";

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

  // --- solo ADMIN
  async local(): Promise<LocalConfig> {
    const { data } = await api.get<LocalConfig>("/config/local");
    return data;
  },
  async guardarLocal(datos: LocalConfig): Promise<LocalConfig> {
    const { data } = await api.put<LocalConfig>("/config/local", datos);
    return data;
  },
  /** Reemplaza TODAS las franjas por las que se envían. */
  async guardarHorarios(franjas: Franja[]): Promise<Franja[]> {
    const { data } = await api.put<Franja[]>("/config/horarios", franjas);
    return data;
  },
  async diasBloqueados(): Promise<DiaBloqueado[]> {
    const { data } = await api.get<DiaBloqueado[]>("/config/dias-bloqueados");
    return data;
  },
  async bloquearDia(datos: DiaBloqueadoInput): Promise<DiaBloqueado> {
    const { data } = await api.post<DiaBloqueado>("/config/dias-bloqueados", datos);
    return data;
  },
  async desbloquearDia(id: number): Promise<void> {
    await api.delete(`/config/dias-bloqueados/${id}`);
  },
  async zonas(): Promise<Zona[]> {
    const { data } = await api.get<Zona[]>("/config/zonas");
    return data;
  },
  async guardarZona(v: { id?: number; datos: ZonaInput }): Promise<Zona> {
    const { data } =
      v.id === undefined
        ? await api.post<Zona>("/config/zonas", v.datos)
        : await api.put<Zona>(`/config/zonas/${v.id}`, v.datos);
    return data;
  },
};
