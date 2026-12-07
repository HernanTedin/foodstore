import { useState, type ChangeEvent } from "react";

import { aplanar } from "@/features/categorias/components/CategoriaFormModal";
import { useArbolCategorias } from "@/features/categorias/hooks/useCategorias";
import { useIngredientes } from "@/features/ingredientes/hooks/useIngredientes";
import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";
import { Modal } from "@/shared/ui/Modal";

import {
  useProductoDetalle,
  useProductosMutations,
} from "../hooks/useProductos";
import type { ProductoAdmin, ProductoDetalle } from "../types/productos";

const MAX_IMAGEN_BYTES = 2 * 1024 * 1024; // 2 MB, igual que en el backend
const UNIDADES = ["UN", "G", "KG", "ML", "L"];
const SELECT =
  "h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm";

/** Una fila del editor de receta. Los números son texto mientras se escribe. */
interface FilaReceta {
  ingredienteId: string;
  cantidad: string;
  unidad: string;
  esRemovible: boolean;
}

interface Props {
  /** null = crear uno nuevo; con datos = editar. */
  producto: ProductoAdmin | null;
  onClose: () => void;
}

/**
 * Al editar hace falta el detalle (trae la receta), que la lista no incluye.
 * Mientras llega se muestra "Cargando…" y recién después se arma el formulario,
 * así los campos arrancan con los valores correctos.
 */
export function ProductoFormModal({ producto, onClose }: Props) {
  const detalle = useProductoDetalle(producto?.id);

  if (producto && !detalle.data) {
    return (
      <Modal open title="Editar producto" onClose={onClose}>
        {detalle.isError ? "No pudimos cargar el producto." : "Cargando…"}
      </Modal>
    );
  }
  return <Formulario producto={detalle.data ?? null} onClose={onClose} />;
}

function Formulario({
  producto,
  onClose,
}: {
  producto: ProductoDetalle | null;
  onClose: () => void;
}) {
  const { guardar, guardarReceta, subirImagen } = useProductosMutations();
  const { data: arbol } = useArbolCategorias();
  const { data: ingredientes } = useIngredientes({
    page: 1,
    size: 100,
    search: "",
    alergeno: "",
    estado: "activos",
  });

  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(producto?.descripcion ?? "");
  const [precio, setPrecio] = useState(
    producto ? String(Number(producto.precio_base)) : "",
  );
  const [stockMinimo, setStockMinimo] = useState(
    producto?.stock_minimo.toString() ?? "0",
  );
  const [disponible, setDisponible] = useState(producto?.disponible ?? true);
  const [categoriaIds, setCategoriaIds] = useState<number[]>(
    producto?.categorias.map((c) => c.id) ?? [],
  );
  const [principalId, setPrincipalId] = useState<number | null>(
    producto?.categorias.find((c) => c.es_principal)?.id ?? null,
  );
  const [filas, setFilas] = useState<FilaReceta[]>(
    producto?.receta.map((r) => ({
      ingredienteId: String(r.ingrediente_id),
      cantidad: String(Number(r.cantidad_requerida)),
      unidad: r.unidad_medida,
      esRemovible: r.es_removible,
    })) ?? [],
  );
  const [imagenUrl, setImagenUrl] = useState(producto?.imagen_url ?? null);
  const [errorImagen, setErrorImagen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const opcionesCategoria = aplanar(arbol ?? []);

  function alternarCategoria(id: number) {
    setCategoriaIds((actuales) =>
      actuales.includes(id)
        ? actuales.filter((c) => c !== id)
        : [...actuales, id],
    );
  }

  // Si la principal ya no está tildada, se usa la primera tildada.
  const principalEfectivo =
    principalId !== null && categoriaIds.includes(principalId)
      ? principalId
      : (categoriaIds[0] ?? null);

  function cambiarFila(indice: number, cambios: Partial<FilaReceta>) {
    setFilas((actuales) =>
      actuales.map((f, i) => (i === indice ? { ...f, ...cambios } : f)),
    );
  }

  function elegirArchivo(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo
    if (!archivo || !producto) return;
    if (archivo.size > MAX_IMAGEN_BYTES) {
      setErrorImagen("La imagen no puede pesar más de 2 MB.");
      return;
    }
    setErrorImagen(null);
    subirImagen.mutate(
      { id: producto.id, archivo },
      {
        onSuccess: (actualizado) => setImagenUrl(actualizado.imagen_url),
        onError: (err) => setErrorImagen(mensajeError(err)),
      },
    );
  }

  async function enviar() {
    const precioNum = Number(precio);
    const stock = Number(stockMinimo);
    if (!nombre.trim()) return setError("El nombre es obligatorio.");
    if (precio === "" || Number.isNaN(precioNum) || precioNum < 0)
      return setError("El precio tiene que ser un número, 0 o mayor.");
    if (!Number.isInteger(stock) || stock < 0)
      return setError("El stock mínimo tiene que ser un número entero, 0 o mayor.");
    if (categoriaIds.length === 0)
      return setError("Elegí al menos una categoría.");

    // Receta: cada fila necesita ingrediente y cantidad mayor a 0, sin repetir ingredientes.
    const usados = new Set<string>();
    for (const f of filas) {
      if (!f.ingredienteId)
        return setError("Elegí el ingrediente en cada fila de la receta.");
      if (usados.has(f.ingredienteId))
        return setError("Un ingrediente no puede repetirse en la receta.");
      usados.add(f.ingredienteId);
      const cantidad = Number(f.cantidad);
      if (f.cantidad === "" || Number.isNaN(cantidad) || cantidad <= 0)
        return setError("La cantidad de cada ingrediente tiene que ser mayor a 0.");
    }

    setError(null);
    try {
      await guardar.mutateAsync({
        id: producto?.id,
        datos: {
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          precio_base: precioNum,
          stock_minimo: stock,
          disponible,
          categoria_ids: categoriaIds,
          categoria_principal_id: principalEfectivo,
        },
      });
      // La receta y la foto solo existen al editar (hace falta que el producto ya tenga id).
      if (producto) {
        await guardarReceta.mutateAsync({
          id: producto.id,
          items: filas.map((f) => ({
            ingrediente_id: Number(f.ingredienteId),
            cantidad_requerida: Number(f.cantidad),
            unidad_medida: f.unidad,
            es_removible: f.esRemovible,
          })),
        });
      }
      onClose();
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  return (
    <EntityFormModal
      open
      wide
      mode={producto ? "edicion" : "alta"}
      entityName="producto"
      submitting={guardar.isPending || guardarReceta.isPending}
      error={error}
      onClose={onClose}
      onSubmit={enviar}
    >
      <Input
        label="Nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
      />

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="producto-descripcion"
          className="text-sm font-medium text-navy-900"
        >
          Descripción
        </label>
        <textarea
          id="producto-descripcion"
          rows={3}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          className="rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-navy-900 focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Precio"
          type="number"
          min={0}
          step="0.01"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
        />
        <Input
          label="Stock mínimo"
          type="number"
          min={0}
          value={stockMinimo}
          onChange={(e) => setStockMinimo(e.target.value)}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-navy-900">Categorías</legend>
        {opcionesCategoria.length === 0 && (
          <p className="text-xs text-navy-500">
            Primero creá al menos una categoría.
          </p>
        )}
        <div className="flex max-h-40 flex-col gap-1.5 overflow-y-auto rounded-lg border border-surface-border p-3">
          {opcionesCategoria.map((o) => (
            <label
              key={o.id}
              className="flex items-center gap-2 text-sm text-navy-700"
            >
              <input
                type="checkbox"
                checked={categoriaIds.includes(o.id)}
                onChange={() => alternarCategoria(o.id)}
              />
              {o.etiqueta}
            </label>
          ))}
        </div>
      </fieldset>

      {categoriaIds.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="categoria-principal"
            className="text-sm font-medium text-navy-900"
          >
            Categoría principal
          </label>
          <select
            id="categoria-principal"
            value={principalEfectivo ?? ""}
            onChange={(e) => setPrincipalId(Number(e.target.value))}
            className={SELECT}
          >
            {opcionesCategoria
              .filter((o) => categoriaIds.includes(o.id))
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.etiqueta.replace(/^(— )+/, "")}
                </option>
              ))}
          </select>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-navy-700">
        <input
          type="checkbox"
          checked={disponible}
          onChange={(e) => setDisponible(e.target.checked)}
        />
        Disponible para la venta
      </label>

      {producto ? (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-navy-900">Foto</legend>
            <div className="flex items-center gap-4">
              {imagenUrl ? (
                <img
                  src={imagenUrl}
                  alt=""
                  className="size-20 rounded-lg object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="grid size-20 place-items-center rounded-lg bg-surface-muted text-xs text-navy-500"
                >
                  Sin foto
                </div>
              )}
              <div className="flex flex-col gap-1">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={elegirArchivo}
                  disabled={subirImagen.isPending}
                  aria-label="Elegir foto del producto"
                  className="text-sm"
                />
                <p className="text-xs text-navy-500">
                  JPG, PNG o WEBP, hasta 2 MB. Se sube apenas la elegís.
                </p>
                {subirImagen.isPending && (
                  <p className="text-xs text-navy-500">Subiendo…</p>
                )}
                {errorImagen && (
                  <p role="alert" className="text-xs text-danger-600">
                    {errorImagen}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-navy-900">Receta</legend>
            {filas.length === 0 && (
              <p className="text-xs text-navy-500">
                Este producto todavía no tiene ingredientes.
              </p>
            )}
            {filas.map((f, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_5rem_5rem] items-center gap-2 sm:grid-cols-[1fr_6rem_5rem_auto_auto]"
              >
                <select
                  aria-label="Ingrediente"
                  value={f.ingredienteId}
                  onChange={(e) =>
                    cambiarFila(i, { ingredienteId: e.target.value })
                  }
                  className={`${SELECT} col-span-3 sm:col-span-1`}
                >
                  <option value="">Elegí un ingrediente…</option>
                  {ingredientes?.items.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.nombre}
                      {ing.es_alergeno ? " (alérgeno)" : ""}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Cantidad"
                  type="number"
                  min={0}
                  step="any"
                  value={f.cantidad}
                  onChange={(e) => cambiarFila(i, { cantidad: e.target.value })}
                  className="h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm"
                />
                <select
                  aria-label="Unidad"
                  value={f.unidad}
                  onChange={(e) => cambiarFila(i, { unidad: e.target.value })}
                  className={SELECT}
                >
                  {UNIDADES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <div className="col-span-3 flex items-center justify-between sm:contents">
                <label className="flex items-center gap-1.5 text-xs text-navy-700">
                  <input
                    type="checkbox"
                    checked={f.esRemovible}
                    onChange={(e) =>
                      cambiarFila(i, { esRemovible: e.target.checked })
                    }
                  />
                  Se puede quitar
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setFilas((actuales) => actuales.filter((_, j) => j !== i))
                  }
                  className="rounded-md px-2 py-1 text-xs font-medium text-danger-600 hover:bg-surface-muted"
                >
                  Quitar
                </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setFilas((actuales) => [
                  ...actuales,
                  { ingredienteId: "", cantidad: "1", unidad: "UN", esRemovible: true },
                ])
              }
              className="self-start rounded-md px-2 py-1 text-sm font-medium text-accent-700 hover:bg-surface-muted"
            >
              + Agregar ingrediente
            </button>
          </fieldset>
        </>
      ) : (
        <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-navy-500">
          Guardá el producto y después, al editarlo, vas a poder subir la foto y
          cargar la receta.
        </p>
      )}
    </EntityFormModal>
  );
}
