import { useNavigate } from "react-router";

/** Navega a /success o /error y vuelve a la misma sección de Configuración. */
export function useResultado(seccion: string) {
  const navigate = useNavigate();
  return (ok: boolean, title: string, message: string) =>
    navigate(ok ? "/success" : "/error", {
      state: {
        title,
        message,
        to: `/configuracion?seccion=${seccion}`,
        cta: "Volver a configuración",
      },
    });
}
