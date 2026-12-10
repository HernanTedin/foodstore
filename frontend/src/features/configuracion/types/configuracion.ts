/** Estado público del local: si está abierto, cuándo abre y dónde queda. */
export interface EstadoLocalPublico {
  abierto: boolean;
  proxima_apertura: string | null;
  motivo: string | null;
  nombre: string | null;
  direccion: string | null;
}

/** Franja horaria de un día. dia_semana: 0 = lunes … 6 = domingo. Horas "HH:MM:SS". */
export interface Franja {
  dia_semana: number;
  hora_apertura: string;
  hora_cierre: string;
  activo: boolean;
}

// ------------------------------------------------------ administración (ADMIN)

export interface LocalConfig {
  nombre: string;
  zona_horaria: string;
  direccion_origen: string | null;
  lat_origen: number | null;
  lng_origen: number | null;
}

export interface DiaBloqueado {
  id: number;
  /** "YYYY-MM-DD" */
  fecha: string;
  motivo: string | null;
  todo_el_dia: boolean;
  hora_desde: string | null;
  hora_hasta: string | null;
}

export type DiaBloqueadoInput = Omit<DiaBloqueado, "id">;

export interface Zona {
  id: number;
  nombre: string;
  /** Puntos [lat, lng] que forman el área. */
  poligono: number[][];
  /** Decimales: llegan como texto. */
  tarifa_base: string;
  tarifa_por_km: string;
  pedido_minimo: string;
  activo: boolean;
}

export interface ZonaInput {
  nombre: string;
  poligono: number[][];
  tarifa_base: number;
  tarifa_por_km: number;
  pedido_minimo: number;
  activo: boolean;
}
