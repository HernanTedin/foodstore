import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

import { useAuthStore } from "@/store/authStore";

/**
 * Cliente HTTP único.
 * - withCredentials: el navegador adjunta la cookie HttpOnly. El token nunca
 *   es accesible desde JavaScript.
 * - Ante un 401 reintenta UNA vez llamando a /auth/refresh; si falla, cierra la sesión.
 */
export const api = axios.create({
  // En desarrollo queda vacía: Vite redirige /api al backend (mismo origen, la cookie viaja sola).
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  withCredentials: true,
  headers: { Accept: "application/json" },
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

const SIN_REFRESH = ["/auth/token", "/auth/refresh", "/auth/register"];

// Si varias consultas reciben 401 a la vez, comparten un único refresh.
let refrescando: Promise<void> | null = null;

function refrescarSesion(): Promise<void> {
  refrescando ??= api
    .post("/auth/refresh")
    .then(() => undefined)
    .finally(() => {
      refrescando = null;
    });
  return refrescando;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    const url = original?.url ?? "";
    const esRutaDeAuth = SIN_REFRESH.some((ruta) => url.endsWith(ruta));

    // Un 403 (sin el rol) nunca cierra la sesión: solo el 401 dispara el refresh.
    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      esRutaDeAuth
    ) {
      return Promise.reject(error);
    }

    original._retry = true;
    try {
      await refrescarSesion();
    } catch {
      // El refresh también falló: la sesión venció. Se limpia y los guards
      // de las rutas protegidas mandan a /login (las públicas siguen andando).
      useAuthStore.getState().clearSession();
      return Promise.reject(error);
    }
    return api(original);
  },
);
