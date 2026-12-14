import { useState } from "react";
import { useNavigate } from "react-router";

import { DataTable, type Column } from "@/shared/components/DataTable";
import { FilterBar, type EstadoFiltro } from "@/shared/components/FilterBar";
import { Paginacion } from "@/shared/components/Paginacion";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Badge } from "@/shared/ui/Badge";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

import { IngredienteFormModal } from "../components/IngredienteFormModal";
import {
  useIngredientes,
  useIngredientesMutations,
} from "@/shared/hooks/useIngredientes";
import type { FiltroAlergeno, IngredienteAdmin } from "@/shared/types/ingredientes";

const BOTON =
  "rounded-md px-3 py-2 text-sm font-medium hover:bg-surface-muted md:px-2 md:py-1 md:text-xs focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none";

export default function IngredientesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [alergeno, setAlergeno] = useState<FiltroAlergeno>("");
  const [estado, setEstado] = useState<EstadoFiltro>("activos");
  // undefined = modal cerrado, null = crear, IngredienteAdmin = editar
  const [editando, setEditando] = useState<IngredienteAdmin | null | undefined>(
    undefined,
  );

  const navigate = useNavigate();
  const openConfirm = useUiStore((s) => s.openConfirm);
  const puedeEscribir = useAuthStore((s) => s.hasRole("ADMIN"));
  const { darDeBaja, reactivar } = useIngredientesMutations();
  const { data, isLoading, isError } = useIngredientes({
    page,
    size: 10,
    search,
    alergeno,
    estado,
  });

  function resultado(ok: boolean, title: string, message: string) {
    navigate(ok ? "/success" : "/error", {
      state: {
        title,
        message,
        to: "/ingredientes",
        cta: "Volver a ingredientes",
      },
    });
  }

  function confirmarBaja(i: IngredienteAdmin) {
    openConfirm({
      title: "Dar de baja ingrediente",
      message: `Vas a dar de baja "${i.nombre}".`,
      confirmLabel: "Dar de baja",
      tone: "danger",
      onConfirm: async () => {
        try {
          await darDeBaja.mutateAsync(i.id);
          resultado(
            true,
            "Ingrediente dado de baja",
            `"${i.nombre}" quedó inactivo.`,
          );
        } catch (e) {
          resultado(false, "No se pudo dar de baja", mensajeError(e));
        }
      },
    });
  }

  function confirmarReactivar(i: IngredienteAdmin) {
    openConfirm({
      title: "Reactivar ingrediente",
      message: `"${i.nombre}" vuelve a estar activo.`,
      confirmLabel: "Reactivar",
      onConfirm: async () => {
        try {
          await reactivar.mutateAsync(i.id);
          resultado(
            true,
            "Ingrediente reactivado",
            `"${i.nombre}" volvió a estar activo.`,
          );
        } catch (e) {
          resultado(false, "No se pudo reactivar", mensajeError(e));
        }
      },
    });
  }

  const columnas: Column<IngredienteAdmin>[] = [
    {
      key: "nombre",
      header: "Nombre",
      render: (i) => (
        <span className="font-medium text-navy-900">{i.nombre}</span>
      ),
    },
    {
      key: "alergeno",
      header: "Alérgeno",
      render: (i) =>
        i.es_alergeno ? <Badge tone="danger">Alérgeno</Badge> : "—",
    },
    {
      key: "elaborado",
      header: "Elaborado",
      render: (i) =>
        i.es_elaborado ? <Badge tone="accent">Elaborado</Badge> : "—",
    },
    { key: "stock", header: "Stock mínimo", render: (i) => i.stock_minimo },
    {
      key: "estado",
      header: "Estado",
      render: (i) =>
        i.deleted_at ? (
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
      render: (i) =>
        i.deleted_at ? (
          <button
            type="button"
            className={`${BOTON} text-accent-700`}
            onClick={() => confirmarReactivar(i)}
          >
            Reactivar
          </button>
        ) : (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              className={`${BOTON} text-navy-700`}
              onClick={() => setEditando(i)}
            >
              Editar
            </button>
            <button
              type="button"
              className={`${BOTON} text-danger-600`}
              onClick={() => confirmarBaja(i)}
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
        <h1 className="text-2xl font-bold text-navy-900">Ingredientes</h1>
        {puedeEscribir && (
          <button
            type="button"
            onClick={() => setEditando(null)}
            className="h-10 rounded-lg bg-accent-600 px-4 text-sm font-semibold text-white hover:bg-accent-700"
          >
            Nuevo ingrediente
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
          <select
            aria-label="Filtrar por alérgeno"
            value={alergeno}
            onChange={(e) => {
              setAlergeno(e.target.value as FiltroAlergeno);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-surface-border bg-surface px-3 text-sm"
          >
            <option value="">Todos</option>
            <option value="si">Solo alérgenos</option>
            <option value="no">Sin alérgenos</option>
          </select>
        }
      />

      {isError && (
        <p
          role="alert"
          className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800"
        >
          No pudimos cargar los ingredientes.
        </p>
      )}

      <DataTable
        columns={columnas}
        rows={data?.items}
        getRowId={(i) => i.id}
        loading={isLoading}
        isInactive={(i) => i.deleted_at !== null}
        emptyTitle="No hay ingredientes para mostrar"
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
        <IngredienteFormModal
          key={editando?.id ?? "nuevo"}
          ingrediente={editando}
          onClose={() => setEditando(undefined)}
        />
      )}
    </div>
  );
}
