import { Suspense, type ComponentType } from "react";

import { Skeleton } from "@/shared/components/Skeleton";

/** Muestra una página diferida; mientras se descarga, un esqueleto de carga (Suspense). */
export function Pagina({ componente: Componente }: { componente: ComponentType }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Cargando">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-40 w-full" />
        </div>
      }
    >
      <Componente />
    </Suspense>
  );
}
