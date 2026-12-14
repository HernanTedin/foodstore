import { useState } from "react";

import { useProductoDetalle } from "@/features/productos/hooks/useProductos";
import { formatearPrecio } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";
import { Modal } from "@/shared/ui/Modal";
import { CANTIDAD_MAXIMA, useCartStore } from "@/store/cartStore";

interface Props {
  productoId: number;
  onClose: () => void;
}

/** Ventana con el detalle del producto: foto, descripción, ingredientes y alérgenos. */
export function ProductoDetalleModal({ productoId, onClose }: Props) {
  const { data: p, isError } = useProductoDetalle(productoId);
  const agregar = useCartStore((s) => s.agregar);
  // Ingredientes que el cliente pide sacar (ids) y cuántas unidades quiere.
  const [excluidos, setExcluidos] = useState<number[]>([]);
  const [cantidad, setCantidad] = useState(1);

  if (!p) {
    return (
      <Modal open title="Producto" onClose={onClose}>
        {isError ? "No pudimos cargar el producto." : "Cargando…"}
      </Modal>
    );
  }

  const removibles = p.receta.filter((r) => r.es_removible);
  // No se puede pedir más de lo que hay (la validación definitiva la hace el backend).
  const stock = Math.floor(Number(p.stock_disponible));
  const maximo = Math.min(CANTIDAD_MAXIMA, stock);
  const sePuedePedir = p.disponible && stock > 0;
  const subtotal = Number(p.precio_base) * cantidad;

  function alternarExclusion(id: number) {
    setExcluidos((actuales) =>
      actuales.includes(id) ? actuales.filter((x) => x !== id) : [...actuales, id],
    );
  }

  function agregarAlCarrito() {
    if (!p) return;
    agregar(
      {
        productoId: p.id,
        nombre: p.nombre,
        imagenUrl: p.imagen_url,
        precio: Number(p.precio_base),
        exclusiones: removibles
          .filter((r) => excluidos.includes(r.ingrediente_id))
          .map((r) => ({ id: r.ingrediente_id, nombre: r.nombre })),
      },
      cantidad,
    );
    onClose();
  }

  return (
    <Modal
      open
      wide
      title={p.nombre}
      onClose={onClose}
      footer={
        sePuedePedir ? (
          // Un solo bloque: cantidad a la izquierda y botón a la derecha, también en el celular.
          <div className="flex w-full items-center gap-3 sm:justify-end">
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-label="Una unidad menos"
                disabled={cantidad <= 1}
                onClick={() => setCantidad((c) => c - 1)}
                className="grid !h-10 !w-10 place-items-center rounded-lg border border-surface-border text-lg hover:bg-surface-muted disabled:opacity-40"
              >
                −
              </button>
              <span aria-live="polite" className="min-w-8 text-center font-semibold">
                {cantidad}
              </span>
              <button
                type="button"
                aria-label="Una unidad más"
                disabled={cantidad >= maximo}
                onClick={() => setCantidad((c) => c + 1)}
                className="grid !h-10 !w-10 place-items-center rounded-lg border border-surface-border text-lg hover:bg-surface-muted disabled:opacity-40"
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={agregarAlCarrito}
              className="h-11 flex-1 rounded-lg bg-accent-600 px-4 text-sm font-semibold text-white hover:bg-accent-700 sm:flex-none"
            >
              Agregar · {formatearPrecio(subtotal)}
            </button>
          </div>
        ) : (
          <p className="text-sm text-navy-500">
            {p.disponible ? "Sin stock por ahora. Volvé a mirar más tarde." : "Este producto no está disponible por ahora."}
          </p>
        )
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        {p.imagen_url ? (
          <img
            src={p.imagen_url}
            alt={p.nombre}
            className="aspect-[4/3] w-full rounded-lg object-cover sm:w-52 sm:self-start"
          />
        ) : (
          <div
            aria-hidden="true"
            className="grid aspect-[4/3] w-full place-items-center rounded-lg bg-surface-muted text-sm text-navy-500 sm:w-52 sm:self-start"
          >
            Sin foto
          </div>
        )}

        <div className="flex flex-1 flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-bold text-navy-900">
              {formatearPrecio(p.precio_base)}
            </span>
            {!p.disponible && <Badge tone="danger">No disponible</Badge>}
          </div>

          <div className="flex flex-wrap gap-1">
            {p.categorias.map((c) => (
              <Badge key={c.id} tone={c.es_principal ? "accent" : "neutral"}>
                {c.nombre}
              </Badge>
            ))}
          </div>

          {p.descripcion && <p className="text-navy-700">{p.descripcion}</p>}

          {p.receta.length > 0 && (
            <section>
              <h3 className="font-semibold text-navy-900">Ingredientes</h3>
              <ul className="mt-1 list-inside list-disc text-navy-700">
                {p.receta.map((r) => (
                  <li key={r.ingrediente_id}>
                    {r.nombre}
                    {r.es_alergeno && (
                      <span className="font-semibold text-danger-600">
                        {" "}
                        (alérgeno)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {sePuedePedir && stock <= 5 && (
            <p className="text-sm font-medium text-danger-600">
              {stock === 1 ? "¡Queda 1!" : `¡Quedan ${stock}!`}
            </p>
          )}

          {removibles.length > 0 && sePuedePedir && (
            <fieldset>
              <legend className="font-semibold text-navy-900">
                Personalizá tu pedido
              </legend>
              <div className="mt-1 flex flex-col">
                {removibles.map((r) => (
                  <label
                    key={r.ingrediente_id}
                    className="flex min-h-10 items-center gap-2 text-navy-700"
                  >
                    <input
                      type="checkbox"
                      checked={excluidos.includes(r.ingrediente_id)}
                      onChange={() => alternarExclusion(r.ingrediente_id)}
                      className="size-4"
                    />
                    Sin {r.nombre.toLowerCase()}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {p.alergenos.length > 0 && (
            <p
              role="note"
              className="rounded-lg bg-danger-50 px-3 py-2 text-red-800"
            >
              <strong>Contiene alérgenos:</strong> {p.alergenos.join(", ")}.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
