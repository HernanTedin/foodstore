import { useState } from "react";

import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { formatearPrecio } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";

import type { Zona } from "../types/configuracion";
import { BOTON_PRIMARIO, TARJETA } from "./estilos";
import { useResultado } from "./useResultado";
import { ZonaFormModal } from "./ZonaFormModal";

/** Zonas de entrega. No se borran: se desactivan (activo = false). */
export function ZonasLista({ zonas }: { zonas: Zona[] }) {
  // undefined = modal cerrado, null = crear, Zona = editar
  const [editando, setEditando] = useState<Zona | null | undefined>(undefined);
  const resultado = useResultado("zonas");

  return (
    <section className={TARJETA}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-navy-900">Zonas de entrega</h2>
          <p className="text-sm text-navy-500">Solo se hacen envíos a direcciones que caen dentro de una zona activa.</p>
        </div>
        <button type="button" onClick={() => setEditando(null)} className={BOTON_PRIMARIO}>
          Nueva zona
        </button>
      </div>

      {zonas.length === 0 ? (
        <EstadoVacio titulo="No hay zonas" descripcion="Sin zonas activas, solo se puede retirar en el local." />
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border">
          {zonas.map((z) => (
            <li key={z.id} className={`flex flex-wrap items-center justify-between gap-2 py-3 ${z.activo ? "" : "opacity-60"}`}>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-navy-900">{z.nombre}</span>
                  <Badge tone={z.activo ? "success" : "neutral"}>{z.activo ? "Activa" : "Inactiva"}</Badge>
                </div>
                <p className="text-sm text-navy-500">
                  {formatearPrecio(z.tarifa_base)} + {formatearPrecio(z.tarifa_por_km)} por km · mínimo{" "}
                  {formatearPrecio(z.pedido_minimo)} · {z.poligono.length} puntos
                </p>
              </div>
              <button type="button" onClick={() => setEditando(z)} className="rounded-md px-3 py-2 text-sm font-medium text-navy-700 hover:bg-surface-muted">
                Editar
              </button>
            </li>
          ))}
        </ul>
      )}

      {editando !== undefined && (
        <ZonaFormModal
          key={editando?.id ?? "nueva"}
          zona={editando}
          onClose={() => setEditando(undefined)}
          onGuardada={(nombre) => resultado(true, "Zona guardada", `La zona "${nombre}" se guardó.`)}
        />
      )}
    </section>
  );
}
