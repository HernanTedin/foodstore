import { Link, useNavigate } from "react-router";

import { authApi } from "@/shared/api/authApi";
import { ROL_NOMBRE } from "@/shared/layout/navigation";
import { useAuthStore } from "@/store/authStore";
import { useCartStore } from "@/store/cartStore";

export function Header({ onAbrirMenu }: { onAbrirMenu: () => void }) {
  const navigate = useNavigate();
  const usuario = useAuthStore((s) => s.usuario);
  const clearSession = useAuthStore((s) => s.clearSession);

  if (!usuario) return null;
  const iniciales =
    `${usuario.nombre[0] ?? ""}${usuario.apellido[0] ?? ""}`.toUpperCase();

  async function salir() {
    await authApi.logout();
    clearSession();
    useCartStore.getState().vaciar();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-surface-border bg-surface px-4 py-3 sm:px-6">
      {/* Botón del menú: sólo se ve en el celular. */}
      <div className="flex items-center gap-2 md:hidden">
        <button
          type="button"
          onClick={onAbrirMenu}
          aria-label="Abrir menú"
          className="grid h-9 w-9 place-items-center rounded-lg border border-surface-border text-xl leading-none text-navy-700 hover:bg-surface-muted"
        >
          ☰
        </button>
        <p className="font-semibold text-navy-900">
          Food <span className="text-accent-600">Store</span>
        </p>
      </div>
      <div className="ml-auto flex items-center gap-2 sm:gap-4">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium text-navy-900">
            {usuario.nombre} {usuario.apellido}
          </p>
          <p className="text-xs text-navy-500">
            {usuario.roles.map((r) => ROL_NOMBRE[r]).join(" · ")}
          </p>
        </div>
        <Link
          to="/perfil"
          aria-label="Mi perfil"
          title="Mi perfil"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-100 text-sm font-semibold text-accent-700 hover:ring-2 hover:ring-accent-600 focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none"
        >
          {iniciales}
        </Link>
        <button
          onClick={salir}
          className="rounded-lg border border-surface-border px-3 py-1.5 text-sm text-navy-700 hover:bg-surface-muted"
        >
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}
