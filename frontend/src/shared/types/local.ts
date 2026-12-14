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
