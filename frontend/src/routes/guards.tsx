import { Navigate, Outlet, useLocation } from "react-router";

import type { ResultState } from "@/pages/ResultPage";
import { AppLayout } from "@/shared/layout/AppLayout";
import { CheckoutLayout } from "@/shared/layout/CheckoutLayout";
import type { RolCodigo } from "@/shared/types/api";
import { useAuthStore } from "@/store/authStore";

/** Ruta que exige sesión iniciada. No arma ningún marco: eso lo decide cada rama. */
export function RutaSesion() {
  const status = useAuthStore((s) => s.status);
  if (status === "checking")
    return <p className="p-8 text-navy-500">Cargando…</p>;
  if (status === "anonymous") return <Navigate to="/login" replace />;
  return <Outlet />;
}

/** Marco del panel: menú lateral y encabezado. */
export function MarcoPanel() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

/** Marco enfocado de la compra (checkout), sin menú lateral. */
export function MarcoCheckout() {
  return (
    <CheckoutLayout>
      <Outlet />
    </CheckoutLayout>
  );
}

/**
 * /success y /error se usan desde el panel y desde la compra. El que navega
 * elige el marco con `marco: "checkout"` en el state; si no, va el del panel.
 */
export function MarcoResultado() {
  const state = (useLocation().state ?? {}) as ResultState;
  return state.marco === "checkout" ? <MarcoCheckout /> : <MarcoPanel />;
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
