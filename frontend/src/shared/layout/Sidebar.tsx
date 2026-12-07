import { NavLink } from "react-router";

import { NAV } from "@/shared/layout/navigation";
import { useAuthStore } from "@/store/authStore";

interface Props {
  /** Menú del celular abierto o cerrado (en pantalla grande siempre se ve). */
  menuAbierto: boolean;
  onCerrar: () => void;
}

/** Links de navegación: se usan igual en la barra fija y en el menú del celular. */
function Links({ onNavegar }: { onNavegar?: () => void }) {
  const hasRole = useAuthStore((s) => s.hasRole);
  const items = NAV.filter((item) => hasRole(...item.roles));

  return (
    <nav className="space-y-1">
      {items.map((item) =>
        item.disponible ? (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            onClick={onNavegar}
            className={({ isActive }) =>
              `flex items-center rounded-lg px-3 py-2 text-sm font-medium text-white hover:bg-navy-800 ${
                isActive ? "bg-navy-800" : ""
              }`
            }
          >
            {item.label}
          </NavLink>
        ) : (
          <span
            key={item.to}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-navy-300 opacity-60"
          >
            {item.label}
            <span className="rounded bg-navy-700 px-1.5 py-0.5 text-[10px] uppercase">
              Pronto
            </span>
          </span>
        ),
      )}
    </nav>
  );
}

function Logo() {
  return (
    <p className="text-xl font-bold text-white">
      Food <span className="text-accent-600">Store</span>
    </p>
  );
}

export function Sidebar({ menuAbierto, onCerrar }: Props) {
  return (
    <>
      {/* Pantalla grande: barra fija a la izquierda. */}
      <aside className="hidden w-60 shrink-0 flex-col bg-navy-900 p-4 md:flex">
        <div className="mb-6 px-2">
          <Logo />
        </div>
        <Links />
      </aside>

      {/* Celular: menú que se desliza desde la izquierda. */}
      {menuAbierto && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-navy-900/50"
            onClick={onCerrar}
            aria-hidden="true"
          />
          <aside
            aria-label="Menú de navegación"
            className="absolute inset-y-0 left-0 flex w-64 max-w-[80%] flex-col overflow-y-auto bg-navy-900 p-4"
          >
            <div className="mb-6 flex items-center justify-between px-2">
              <Logo />
              <button
                type="button"
                onClick={onCerrar}
                aria-label="Cerrar menú"
                className="grid h-9 w-9 place-items-center rounded-full text-2xl leading-none text-white hover:bg-navy-800"
              >
                ×
              </button>
            </div>
            <Links onNavegar={onCerrar} />
          </aside>
        </div>
      )}
    </>
  );
}
