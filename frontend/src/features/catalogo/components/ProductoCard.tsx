import type { ProductoAdmin } from "@/features/productos/types/productos";
import { formatearPrecio } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";

interface Props {
  producto: ProductoAdmin;
  onVer: () => void;
}

/** Tarjeta de un producto en el catálogo. Al tocarla se abre su detalle. */
export function ProductoCard({ producto, onVer }: Props) {
  const sinStock = producto.disponible && Number(producto.stock_disponible) <= 0;
  const principal =
    producto.categorias.find((c) => c.es_principal) ?? producto.categorias[0];

  return (
    <button
      type="button"
      onClick={onVer}
      className="flex flex-col overflow-hidden rounded-xl border border-surface-border bg-surface text-left transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none"
    >
      {producto.imagen_url ? (
        <img
          src={producto.imagen_url}
          alt=""
          className={`aspect-[4/3] w-full object-cover ${
            producto.disponible && !sinStock ? "" : "opacity-50"
          }`}
        />
      ) : (
        <div
          aria-hidden="true"
          className="grid aspect-[4/3] w-full place-items-center bg-surface-muted text-sm text-navy-500"
        >
          Sin foto
        </div>
      )}
      <div className="flex flex-1 flex-col gap-1 p-3">
        {principal && (
          <span className="text-xs font-medium text-accent-700">
            {principal.nombre}
          </span>
        )}
        <h2 className="text-sm font-semibold text-navy-900">{producto.nombre}</h2>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <span className="text-base font-bold text-navy-900">
            {formatearPrecio(producto.precio_base)}
          </span>
          {!producto.disponible && <Badge tone="danger">No disponible</Badge>}
          {sinStock && <Badge tone="danger">Sin stock</Badge>}
        </div>
      </div>
    </button>
  );
}
