import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

/**
 * Marco enfocado para la compra: la misma barra de la tienda, pero sin menú,
 * carrito ni panel. Solo la marca y una salida clara de vuelta al carrito
 * (salvo en /success: el pedido ya se creó y el carrito quedó vacío).
 */
export function CheckoutLayout({ children }: { children: ReactNode }) {
  const pedidoCreado = useLocation().pathname === "/success";
  return (
    <div className="flex min-h-dvh flex-col bg-surface-muted">
      <header className="bg-navy-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <Link to="/catalogo" className="text-xl font-bold text-white">
            Food <span className="text-accent-600">Store</span>
          </Link>
          {!pedidoCreado && (
            <Link
              to="/carrito"
              className="-mr-2 inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-white hover:bg-navy-800"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  d="M12.5 15 7.5 10l5-5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Volver al carrito
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">
        {children}
      </main>
    </div>
  );
}
