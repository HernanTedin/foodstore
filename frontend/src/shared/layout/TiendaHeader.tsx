import { Link } from "react-router";

import { useAuthStore } from "@/store/authStore";
import { useCartStore } from "@/store/cartStore";

/** Encabezado de las pantallas de la tienda (catálogo y carrito): sirve con o sin sesión. */
export function TiendaHeader() {
  const status = useAuthStore((s) => s.status);
  // Selector: el encabezado solo se vuelve a dibujar cuando cambia este número.
  const cantidad = useCartStore((s) => s.itemCount());

  return (
    <header className="bg-navy-900">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <Link to="/catalogo" className="text-xl font-bold text-white">
          Food <span className="text-accent-600">Store</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            to="/carrito"
            aria-label={`Carrito, ${cantidad} ${cantidad === 1 ? "producto" : "productos"}`}
            className="relative flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-white hover:bg-navy-800"
          >
            <span aria-hidden="true">🛒</span>
            <span className="hidden sm:inline">Carrito</span>
            {cantidad > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-accent-600 px-1.5 text-xs font-bold text-white">
                {cantidad}
              </span>
            )}
          </Link>

          {status === "authenticated" ? (
            <Link
              to="/"
              className="text-sm font-medium text-white hover:underline"
            >
              Mi panel
            </Link>
          ) : (
            <Link
              to="/login"
              className="rounded-lg bg-accent-600 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-700"
            >
              Ingresar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
