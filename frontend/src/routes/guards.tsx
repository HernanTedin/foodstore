import { Navigate, Outlet } from "react-router";

import { AppLayout } from "@/shared/layout/AppLayout";
import type { RolCodigo } from "@/shared/types/api";
import { useAuthStore } from "@/store/authStore";

/**
 * Ruta que exige sesión iniciada. Si hay sesión, arma el marco de la app
 * (menú lateral y encabezado) y muestra adentro la página que corresponda.
 */
export function RutaProtegida() {
  const status = useAuthStore((s) => s.status);
  if (status === "checking")
    return <p className="p-8 text-navy-500">Cargando…</p>;
  if (status === "anonymous") return <Navigate to="/login" replace />;
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

/** Ruta que además exige alguno de los roles indicados. */
export function RutaConRol({ roles }: { roles: RolCodigo[] }) {
  const hasRole = useAuthStore((s) => s.hasRole);
  if (!hasRole(...roles)) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-5xl font-bold text-accent-700">403</p>
        <h1 className="mt-4 text-xl font-bold text-navy-900">
          No tenés acceso a esta sección
        </h1>
        <p className="mt-2 text-sm text-navy-500">
          Tu usuario no tiene el rol necesario. Si creés que es un error, hablá
          con un administrador.
        </p>
      </div>
    );
  }
  return <Outlet />;
}
