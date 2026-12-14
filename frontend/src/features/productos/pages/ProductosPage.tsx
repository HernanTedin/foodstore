import { useState } from "react";
import { useNavigate } from "react-router";

import { aplanar } from "@/shared/lib/aplanarCategorias";
import { useArbolCategorias } from "@/shared/hooks/useCategorias";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { FilterBar, type EstadoFiltro } from "@/shared/components/FilterBar";
import { Paginacion } from "@/shared/components/Paginacion";
import { formatearPrecio } from "@/shared/lib/format";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Badge } from "@/shared/ui/Badge";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

import { ProductoFormModal } from "../components/ProductoFormModal";
import { useProductos, useProductosMutations } from "@/shared/hooks/useProductos";
import type { FiltroDisponible, ProductoAdmin } from "@/shared/types/productos";

const BOTON =
  "rounded-md px-3 py-2 text-sm font-medium hover:bg-surface-muted md:px-2 md:py-1 md:text-xs focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none";
const SELECT =
  "h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm";

export default function ProductosPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [disponible, setDisponible] = useState<FiltroDisponible>("");
  const [estado, setEstado] = useState<EstadoFiltro>("activos");
  // undefined = modal cerrado, null = crear, ProductoAdmin = editar
  const [editando, setEditando] = useState<ProductoAdmin | null | undefined>(
    undefined,
  );

  const navigate = useNavigate();
  const openConfirm = useUiStore((s) => s.openConfirm);
  const puedeEscribir = useAuthStore((s) => s.hasRole("ADMIN"));
  const puedeDisponibilidad = useAuthStore((s) => s.hasRole("ADMIN", "STOCK"));
  const { cambiarDisponibilidad, darDeBaja, reactivar } = useProductosMutations();
  const { data: arbol } = useArbolCategorias();
  const { data, isLoading, isError } = useProductos({
    page,
    size: 10,
    search,
    categoriaId,
    disponible,
    estado,
  });

  function resultado(ok: boolean, title: string, message: string) {
    navigate(ok ? "/success" : "/error", {
      state: { title, message, to: "/productos", cta: "Volver a productos" },
    });
  }

  function confirmarBaja(p: ProductoAdmin) {
    openConfirm({
      title: "Dar de baja producto",
      message: `Vas a dar de baja "${p.nombre}". Va a dejar de verse en el catálogo.`,
      confirmLabel: "Dar de baja",
      tone: "danger",
      onConfirm: async () => {
        try {
          await darDeBaja.mutateAsync(p.id);
          resultado(true, "Producto dado de baja", `"${p.nombre}" quedó inactivo.`);
        } catch (e) {
          resultado(false, "No se pudo dar de baja", mensajeError(e));
        }
      },
    });
  }

  function confirmarReactivar(p: ProductoAdmin) {
    openConfirm({
      title: "Reactivar producto",
      message: `"${p.nombre}" vuelve a estar activo, pero queda NO disponible: habilitalo cuando esté listo para vender.`,
      confirmLabel: "Reactivar",
      onConfirm: async () => {
        try {
          await reactivar.mutateAsync(p.id);
          resultado(true, "Producto reactivado", `"${p.nombre}" volvió a estar activo.`);
        } catch (e) {
          resultado(false, "No se pudo reactivar", mensajeError(e));
        }
      },
    });
  }

  function alternarDisponibilidad(p: ProductoAdmin) {
    cambiarDisponibilidad.mutate(
      { id: p.id, disponible: !p.disponible },
      {
        onError: (e) =>
          resultado(false, "No se pudo cambiar", mensajeError(e)),
      },
    );
  }

  const columnas: Column<ProductoAdmin>[] = [
    {
      key: "imagen",
      header: "",
      className: "w-14",
      render: (p) =>
        p.imagen_url ? (
          <img
            src={p.imagen_url}
            alt=""
            className="size-10 rounded-md object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="size-10 rounded-md bg-surface-muted"
          />
        ),
    },
    {
      key: "nombre",
      header: "Producto",
      render: (p) => (
        <span className="font-medium text-navy-900">{p.nombre}</span>
      ),
    },
    {
      key: "categorias",
      header: "Categorías",
      render: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.categorias.map((c) => (
            <Badge key={c.id} tone={c.es_principal ? "accent" : "neutral"}>
              {c.nombre}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "precio",
      header: "Precio",
      render: (p) => formatearPrecio(p.precio_base),
    },
    {
      key: "disponible",
      header: "Disponible",
      render: (p) => {
        const badge = p.disponible ? (
          <Badge tone="success">Disponible</Badge>
        ) : (
          <Badge tone="danger">No disponible</Badge>
        );
        if (p.deleted_at || !puedeDisponibilidad) return badge;
        return (
          <button
            type="button"
            title="Tocá para cambiar"
            onClick={() => alternarDisponibilidad(p)}
            disabled={cambiarDisponibilidad.isPending}
          >
            {badge}
          </button>
        );
      },
    },
    {
      key: "estado",
      header: "Estado",
      render: (p) =>
        p.deleted_at ? (
          <Badge tone="neutral">Inactivo</Badge>
        ) : (
          <Badge tone="success">Activo</Badge>
        ),
    },
  ];

  if (puedeEscribir) {
    columnas.push({
      key: "acciones",
      header: "Acciones",
      render: (p) =>
        p.deleted_at ? (
          <button
            type="button"
            className={`${BOTON} text-accent-700`}
            onClick={() => confirmarReactivar(p)}
          >
            Reactivar
          </button>
        ) : (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              className={`${BOTON} text-navy-700`}
              onClick={() => setEditando(p)}
            >
              Editar
            </button>
            <button
              type="button"
              className={`${BOTON} text-danger-600`}
              onClick={() => confirmarBaja(p)}
            >
              Dar de baja
            </button>
          </div>
        ),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Productos</h1>
        {puedeEscribir && (
          <button
            type="button"
            onClick={() => setEditando(null)}
            className="h-10 rounded-lg bg-accent-600 px-4 text-sm font-semibold text-white hover:bg-accent-700"
          >
            Nuevo producto
          </button>
        )}
      </div>

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        estado={estado}
        onEstadoChange={(v) => {
          setEstado(v);
          setPage(1);
        }}
        placeholder="Buscar por nombre…"
        extra={
          <>
            <select
              aria-label="Filtrar por categoría"
              value={categoriaId}
              onChange={(e) => {
                setCategoriaId(e.target.value);
                setPage(1);
              }}
              className={SELECT}
            >
              <option value="">Todas las categorías</option>
              {aplanar(arbol ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.etiqueta}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por disponibilidad"
              value={disponible}
              onChange={(e) => {
                setDisponible(e.target.value as FiltroDisponible);
                setPage(1);
              }}
              className={SELECT}
            >
              <option value="">Disponibles o no</option>
              <option value="si">Solo disponibles</option>
              <option value="no">Solo no disponibles</option>
            </select>
          </>
        }
      />

      {isError && (
        <p
          role="alert"
          className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800"
        >
          No pudimos cargar los productos.
        </p>
      )}

      <DataTable
        columns={columnas}
        rows={data?.items}
        getRowId={(p) => p.id}
        loading={isLoading}
        isInactive={(p) => p.deleted_at !== null}
        emptyTitle="No hay productos para mostrar"
        footer={
          data && (
            <Paginacion
              page={data.page}
              pages={data.pages}
              total={data.total}
              onChange={setPage}
            />
          )
        }
      />

      {editando !== undefined && (
        <ProductoFormModal
          key={editando?.id ?? "nuevo"}
          producto={editando}
          onClose={() => setEditando(undefined)}
        />
      )}
    </div>
  );
}
