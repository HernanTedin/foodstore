import { useState } from "react";
import { useNavigate } from "react-router";

import { DataTable, type Column } from "@/shared/components/DataTable";
import { FilterBar, type EstadoFiltro } from "@/shared/components/FilterBar";
import { Paginacion } from "@/shared/components/Paginacion";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Badge } from "@/shared/ui/Badge";
import { useUiStore } from "@/store/uiStore";

import { CategoriaFormModal } from "../components/CategoriaFormModal";
import { useCategorias, useCategoriasMutations } from "@/shared/hooks/useCategorias";
import type { CategoriaAdmin } from "@/shared/types/categorias";

const BOTON =
  "rounded-md px-3 py-2 text-sm font-medium hover:bg-surface-muted md:px-2 md:py-1 md:text-xs focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none";

export default function CategoriasPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [estado, setEstado] = useState<EstadoFiltro>("activos");
  // undefined = modal cerrado, null = crear, CategoriaAdmin = editar
  const [editando, setEditando] = useState<CategoriaAdmin | null | undefined>(
    undefined,
  );

  const navigate = useNavigate();
  const openConfirm = useUiStore((s) => s.openConfirm);
  const { darDeBaja, reactivar } = useCategoriasMutations();
  const { data, isLoading, isError } = useCategorias({
    page,
    size: 10,
    search,
    estado,
  });

  function resultado(ok: boolean, title: string, message: string) {
    navigate(ok ? "/success" : "/error", {
      state: { title, message, to: "/categorias", cta: "Volver a categorías" },
    });
  }

  function confirmarBaja(c: CategoriaAdmin) {
    openConfirm({
      title: "Dar de baja categoría",
      message: `Vas a dar de baja "${c.nombre}".`,
      confirmLabel: "Dar de baja",
      tone: "danger",
      onConfirm: async () => {
        try {
          await darDeBaja.mutateAsync(c.id);
          resultado(
            true,
            "Categoría dada de baja",
            `"${c.nombre}" quedó inactiva.`,
          );
        } catch (e) {
          resultado(false, "No se pudo dar de baja", mensajeError(e));
        }
      },
    });
  }

  function confirmarReactivar(c: CategoriaAdmin) {
    openConfirm({
      title: "Reactivar categoría",
      message: `"${c.nombre}" vuelve a estar activa.`,
      confirmLabel: "Reactivar",
      onConfirm: async () => {
        try {
          await reactivar.mutateAsync(c.id);
          resultado(
            true,
            "Categoría reactivada",
            `"${c.nombre}" volvió a estar activa.`,
          );
        } catch (e) {
          resultado(false, "No se pudo reactivar", mensajeError(e));
        }
      },
    });
  }

  const columnas: Column<CategoriaAdmin>[] = [
    {
      key: "nombre",
      header: "Nombre",
      render: (c) => (
        <span className="font-medium text-navy-900">{c.nombre}</span>
      ),
    },
    {
      key: "padre",
      header: "Categoría padre",
      render: (c) => c.parent_nombre ?? "—",
    },
    {
      key: "descripcion",
      header: "Descripción",
      render: (c) => c.descripcion ?? "—",
    },
    {
      key: "estado",
      header: "Estado",
      render: (c) =>
        c.deleted_at ? (
          <Badge tone="neutral">Inactiva</Badge>
        ) : (
          <Badge tone="success">Activa</Badge>
        ),
    },
    {
      key: "acciones",
      header: "Acciones",
      render: (c) =>
        c.deleted_at ? (
          <button
            type="button"
            className={`${BOTON} text-accent-700`}
            onClick={() => confirmarReactivar(c)}
          >
            Reactivar
          </button>
        ) : (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              className={`${BOTON} text-navy-700`}
              onClick={() => setEditando(c)}
            >
              Editar
            </button>
            <button
              type="button"
              className={`${BOTON} text-danger-600`}
              onClick={() => confirmarBaja(c)}
            >
              Dar de baja
            </button>
          </div>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">Categorías</h1>
        <button
          type="button"
          onClick={() => setEditando(null)}
          className="h-10 rounded-lg bg-accent-600 px-4 text-sm font-semibold text-white hover:bg-accent-700"
        >
          Nueva categoría
        </button>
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
      />

      {isError && (
        <p
          role="alert"
          className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800"
        >
          No pudimos cargar las categorías.
        </p>
      )}

      <DataTable
        columns={columnas}
        rows={data?.items}
        getRowId={(c) => c.id}
        loading={isLoading}
        isInactive={(c) => c.deleted_at !== null}
        emptyTitle="No hay categorías para mostrar"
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
        <CategoriaFormModal
          key={editando?.id ?? "nueva"}
          categoria={editando}
          onClose={() => setEditando(undefined)}
        />
      )}
    </div>
  );
}
