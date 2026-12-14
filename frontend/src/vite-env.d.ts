/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base de la API. Vacía en desarrollo (se usa el proxy de Vite hacia /api/v1). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
