import { useProductoDetalle } from "@/features/productos/hooks/useProductos";
import { formatearPrecio } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";
import { Modal } from "@/shared/ui/Modal";

interface Props {
  productoId: number;
  onClose: () => void;
}

/** Ventana con el detalle del producto: foto, descripción, ingredientes y alérgenos. */
export function ProductoDetalleModal({ productoId, onClose }: Props) {
  const { data: p, isError } = useProductoDetalle(productoId);

  if (!p) {
    return (
      <Modal open title="Producto" onClose={onClose}>
        {isError ? "No pudimos cargar el producto." : "Cargando…"}
      </Modal>
    );
  }

  return (
    <Modal open wide title={p.nombre} onClose={onClose}>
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
