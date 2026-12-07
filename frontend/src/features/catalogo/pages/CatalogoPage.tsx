import { useState } from "react";
import { Link } from "react-router";

import { useArbolCategorias } from "@/features/categorias/hooks/useCategorias";
import type { CategoriaNodo } from "@/features/categorias/types/categorias";
import { useProductos } from "@/features/productos/hooks/useProductos";
import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { Paginacion } from "@/shared/components/Paginacion";
import { Skeleton } from "@/shared/components/Skeleton";
import { useDebouncedValue } from "@/shared/lib/useDebouncedValue";
import { useAuthStore } from "@/store/authStore";

import { ProductoCard } from "../components/ProductoCard";
import { ProductoDetalleModal } from "../components/ProductoDetalleModal";

/** Lista simple con el nombre de todas las categorías del árbol. */
function aplanarNombres(nodos: CategoriaNodo[]): { id: number; nombre: string }[] {
  return nodos.flatMap((n) => [
    { id: n.id, nombre: n.nombre },
    ...aplanarNombres(n.hijos),
  ]);
}

/** Catálogo público: cualquier persona lo puede ver sin iniciar sesión. */
export default function CatalogoPage() {
  const status = useAuthStore((s) => s.status);
  const [texto, setTexto] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [page, setPage] = useState(1);
  const [verId, setVerId] = useState<number | null>(null);

  const search = useDebouncedValue(texto, 400);
  const { data: arbol } = useArbolCategorias();
  const { data, isLoading, isError } = useProductos({
    page,
    size: 12,
    search,
    categoriaId,
    disponible: "",
    estado: "activos",
  });

  const categorias = aplanarNombres(arbol ?? []);
  const chip = (activo: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none ${
      activo
        ? "border-navy-900 bg-navy-900 text-white"
        : "border-surface-border bg-surface text-navy-700 hover:bg-surface-muted"
    }`;

  return (
    <div className="min-h-dvh bg-surface-muted">
      <header className="bg-navy-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <p className="text-xl font-bold text-white">
            Food <span className="text-accent-600">Store</span>
          </p>
          {status === "authenticated" ? (
            <Link to="/" className="text-sm font-medium text-white hover:underline">
              Ir a mi panel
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
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-4 p-4 sm:gap-5 sm:p-6">
        <h1 className="text-2xl font-bold text-navy-900">Nuestro menú</h1>

        <input
          type="search"
          aria-label="Buscar productos"
          placeholder="Buscar productos…"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setPage(1);
          }}
          className="h-11 rounded-lg border border-surface-border bg-surface px-4 text-sm focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none"
        />

        <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías">
          <button
            type="button"
            aria-pressed={categoriaId === ""}
            className={chip(categoriaId === "")}
            onClick={() => {
              setCategoriaId("");
              setPage(1);
            }}
          >
            Todas
          </button>
          {categorias.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={categoriaId === String(c.id)}
              className={chip(categoriaId === String(c.id))}
              onClick={() => {
                setCategoriaId(String(c.id));
                setPage(1);
              }}
            >
              {c.nombre}
            </button>
          ))}
        </div>

        {isError && (
          <p
            role="alert"
            className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800"
          >
            No pudimos cargar los productos. Probá de nuevo en unos segundos.
          </p>
        )}

        {isLoading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-48 w-full" />
            ))}
          </div>
        )}

        {data && data.items.length === 0 && (
          <div className="rounded-xl border border-surface-border bg-surface">
            <EstadoVacio
              titulo="No encontramos productos"
              descripcion="Probá con otra búsqueda o con otra categoría."
            />
          </div>
        )}

        {data && data.items.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {data.items.map((p) => (
              <ProductoCard key={p.id} producto={p} onVer={() => setVerId(p.id)} />
            ))}
          </div>
        )}

        {data && (
          <div className="rounded-xl bg-surface">
            <Paginacion
              page={data.page}
              pages={data.pages}
              total={data.total}
              onChange={setPage}
            />
          </div>
        )}
      </main>

      {verId !== null && (
        <ProductoDetalleModal productoId={verId} onClose={() => setVerId(null)} />
      )}
    </div>
  );
}
