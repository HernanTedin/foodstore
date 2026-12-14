import { useSearchParams } from "react-router";

import { Skeleton } from "@/shared/components/Skeleton";

import { DiasBloqueados } from "../components/DiasBloqueados";
import { ERROR } from "../components/estilos";
import { HorariosEditor } from "../components/HorariosEditor";
import { LocalForm } from "../components/LocalForm";
import { ZonasLista } from "../components/ZonasLista";
import { useEstadoLocal, useHorarios } from "@/shared/hooks/useLocalPublico";

import { useDiasBloqueados, useLocalConfig, useZonas } from "../hooks/useLocal";

const SECCIONES = [
  { id: "local", label: "Local" },
  { id: "horarios", label: "Horarios" },
  { id: "dias", label: "Días cerrados" },
  { id: "zonas", label: "Zonas de entrega" },
] as const;

/** Configuración del local (solo ADMIN). La sección activa va en la URL (?seccion=…). */
export default function ConfiguracionPage() {
  const [params, setParams] = useSearchParams();
  const seccion = SECCIONES.find((s) => s.id === params.get("seccion"))?.id ?? "local";

  const estado = useEstadoLocal();
  const local = useLocalConfig();
  const horarios = useHorarios();
  const dias = useDiasBloqueados();
  const zonas = useZonas();

  const consulta = { local, horarios, dias, zonas }[seccion];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Configuración</h1>
        {estado.data && (
          <span className={`text-sm font-medium ${estado.data.abierto ? "text-success-600" : "text-danger-600"}`}>
            ● {estado.data.abierto ? "Abierto ahora" : "Cerrado ahora"}
          </span>
        )}
      </div>

      {/* Pestañas: en el celular se desplazan de costado */}
      <div role="tablist" aria-label="Secciones" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SECCIONES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={seccion === s.id}
            onClick={() => setParams({ seccion: s.id }, { replace: true })}
            className="shrink-0 rounded-lg px-4 py-2 text-sm font-medium text-navy-700 hover:bg-surface aria-selected:bg-navy-900 aria-selected:text-white"
          >
            {s.label}
          </button>
        ))}
      </div>

      {consulta.isLoading && <Skeleton className="h-64 w-full" />}
      {consulta.isError && <p role="alert" className={ERROR}>No pudimos cargar esta sección.</p>}

      {seccion === "local" && local.data && <LocalForm local={local.data} />}
      {seccion === "horarios" && horarios.data && <HorariosEditor franjas={horarios.data} />}
      {seccion === "dias" && dias.data && <DiasBloqueados dias={dias.data} />}
      {seccion === "zonas" && zonas.data && <ZonasLista zonas={zonas.data} />}
    </div>
  );
}
