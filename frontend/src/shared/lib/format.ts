/**
 * Cuándo abre el local, en relativo: "hoy a las 11:00", "mañana a las 11:00"
 * o "el jueves 10/12 a las 11:00".
 */
export function formatearApertura(iso: string, ahora: Date = new Date()): string {
  const fecha = new Date(iso);
  const hora = fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  const soloDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((soloDia(fecha) - soloDia(ahora)) / 86_400_000);
  if (dias <= 0) return `hoy a las ${hora}`;
  if (dias === 1) return `mañana a las ${hora}`;
  // El día se arma a mano: es-AR con month numérico da "10-12", que parece un rango.
  const semana = fecha.toLocaleDateString("es-AR", { weekday: "long" });
  return `el ${semana} ${fecha.getDate()}/${fecha.getMonth() + 1} a las ${hora}`;
}

const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

/**
 * Resume los horarios de atención en una lista corta, juntando días seguidos
 * con las mismas franjas: [{ dias: "Todos los días", horas: "11:00 a 15:00 y 19:00 a 23:59" }].
 * Recibe franjas con dia_semana 0 = lunes … 6 = domingo y horas "HH:MM:SS".
 */
export function resumirHorarios(
  franjas: { dia_semana: number; hora_apertura: string; hora_cierre: string; activo: boolean }[],
): { dias: string; horas: string }[] {
  const hhmm = (h: string) => h.slice(0, 5);
  const porDia = DIAS.map((_, dia) =>
    franjas
      .filter((f) => f.activo && f.dia_semana === dia)
      .sort((a, b) => a.hora_apertura.localeCompare(b.hora_apertura))
      .map((f) => `${hhmm(f.hora_apertura)} a ${hhmm(f.hora_cierre)}`)
      .join(" y "),
  );

  // Tramos de días seguidos con el mismo horario.
  const tramos: { desde: number; hasta: number; horas: string }[] = [];
  porDia.forEach((horas, dia) => {
    const ultimo = tramos.at(-1);
    if (ultimo && ultimo.horas === horas) ultimo.hasta = dia;
    else tramos.push({ desde: dia, hasta: dia, horas });
  });

  const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return tramos
    .filter((t) => t.horas !== "")
    .map((t) => ({
      dias:
        t.desde === 0 && t.hasta === 6
          ? "Todos los días"
          : t.desde === t.hasta
            ? mayuscula(DIAS[t.desde])
            : `${mayuscula(DIAS[t.desde])} a ${DIAS[t.hasta]}`,
      horas: t.horas,
    }));
}

/** Formatea un precio en pesos: "4500.00" → "$ 4.500,00". */
export function formatearPrecio(valor: string | number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
  }).format(Number(valor));
}
