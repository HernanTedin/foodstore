import { Link } from "react-router";

import { PanelMetricas } from "@/features/metricas/components/PanelMetricas";
import { useAuthStore } from "@/store/authStore";

const ACCESO =
  "flex flex-col gap-1 rounded-xl border border-surface-border bg-surface p-4 hover:shadow-md focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none";

/** Inicio: métricas para ADMIN y STOCK; accesos rápidos y datos de la cuenta para el resto. */
export default function PanelPage() {
  const usuario = useAuthStore((s) => s.usuario);
  const hasRole = useAuthStore((s) => s.hasRole);
  const esAdmin = hasRole("ADMIN");
  const veMetricas = esAdmin || hasRole("STOCK");

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Hola, {usuario?.nombre} 👋</h1>
        <p className="mt-1 text-navy-500">
          {veMetricas ? "Así viene el local." : "Bienvenido a Food Store."}
        </p>
      </div>

      {veMetricas ? (
        <PanelMetricas esAdmin={esAdmin} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hasRole("CLIENT") && (
            <>
              <Link to="/catalogo" className={ACCESO}>
                <span className="font-semibold text-navy-900">Ver el menú</span>
                <span className="text-sm text-navy-500">Elegí y armá tu pedido.</span>
              </Link>
              <Link to="/mis-pedidos" className={ACCESO}>
                <span className="font-semibold text-navy-900">Mis pedidos</span>
                <span className="text-sm text-navy-500">Seguí el estado de lo que pediste.</span>
              </Link>
            </>
          )}
          {hasRole("PEDIDOS") && (
            <Link to="/pedidos" className={ACCESO}>
              <span className="font-semibold text-navy-900">Pedidos</span>
              <span className="text-sm text-navy-500">Registrá pagos y avanzá los estados.</span>
            </Link>
          )}
          <section className="rounded-xl border border-surface-border bg-surface p-4">
            <h2 className="font-semibold text-navy-900">Tu cuenta</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-navy-500">Email</dt>
                <dd className="break-all text-right text-navy-900">{usuario?.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-navy-500">Teléfono</dt>
                <dd className="text-navy-900">{usuario?.telefono ?? "—"}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}
