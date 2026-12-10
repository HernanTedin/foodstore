import { useState } from "react";
import { useNavigate } from "react-router";

import { EntityFormModal } from "@/shared/components/EntityFormModal";
import { mensajeError } from "@/shared/lib/mensajeError";
import { Input } from "@/shared/ui/Input";

import { useInventarioMutations } from "../hooks/useInventario";
import { cantidad as fmt, fecha, MOTIVOS_MERMA } from "../lib";
import type { Lote, TipoItem, TipoManual } from "../types/inventario";
import { CAMPO } from "./estilos";

interface Props {
  tipo: TipoItem;
  id: number;
  nombre: string;
  /** Solo productos: lotes existentes, para aplicar una merma o un ajuste a uno puntual. */
  lotes: Lote[];
  onClose: () => void;
}

const TIPOS: { value: TipoManual; label: string; ayuda: string }[] = [
  { value: "ENTRADA", label: "Entrada", ayuda: "Compra o ingreso de mercadería." },
  { value: "MERMA", label: "Merma", ayuda: "Pérdida: vencimiento, rotura, consumo interno o error de producción." },
  { value: "AJUSTE_POSITIVO", label: "Ajuste positivo", ayuda: "El conteo físico dio más de lo registrado." },
  { value: "AJUSTE_NEGATIVO", label: "Ajuste negativo", ayuda: "El conteo físico dio menos de lo registrado." },
];

/** Alta manual de un movimiento (RN-07). Las salidas y reservas las genera el sistema. */
export function MovimientoFormModal({ tipo: tipoItem, id, nombre, lotes, onClose }: Props) {
  const navigate = useNavigate();
  const { registrar } = useInventarioMutations();
  const [tipo, setTipo] = useState<TipoManual>("ENTRADA");
  const [cant, setCant] = useState("");
  const [motivo, setMotivo] = useState("");
  const [conLote, setConLote] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [vence, setVence] = useState("");
  const [loteId, setLoteId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const esProducto = tipoItem === "producto";
  const resta = tipo === "MERMA" || tipo === "AJUSTE_NEGATIVO";

  function enviar() {
    const n = Number(cant.replace(",", "."));
    if (!cant || Number.isNaN(n) || n <= 0) return setError("La cantidad tiene que ser mayor a 0.");
    if (tipo === "MERMA" && !motivo) return setError("Elegí el motivo de la merma.");
    if (conLote && tipo === "ENTRADA" && (!codigo.trim() || !vence))
      return setError("Para ingresar un lote completá el código y el vencimiento.");
    setError(null);
    registrar.mutate(
      {
        tipo: tipoItem,
        id,
        datos: {
          tipo,
          cantidad: n,
          motivo: motivo.trim() || null,
          codigo_lote: esProducto && tipo === "ENTRADA" && conLote ? codigo.trim() : null,
          fecha_vencimiento: esProducto && tipo === "ENTRADA" && conLote ? vence : null,
          lote_id: esProducto && tipo !== "ENTRADA" && loteId ? Number(loteId) : null,
        },
      },
      {
        onSuccess: () =>
          navigate("/success", {
            state: {
              title: "Movimiento registrado",
              message: `${TIPOS.find((t) => t.value === tipo)?.label} de ${fmt(n)} en ${nombre}.`,
              to: `/inventario/${tipoItem}/${id}`,
              cta: "Volver al detalle",
            },
          }),
        onError: (e) => setError(mensajeError(e)),
      },
    );
  }

  return (
    <EntityFormModal
      open
      mode="alta"
      entityName={`movimiento · ${nombre}`}
      submitting={registrar.isPending}
      error={error}
      onClose={onClose}
      onSubmit={enviar}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-navy-900">Tipo</legend>
        {TIPOS.map((t) => (
          <label
            key={t.value}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-surface-border p-2.5 text-sm has-[:checked]:border-navy-900 has-[:checked]:bg-surface-muted"
          >
            <input
              type="radio"
              name="tipo"
              className="mt-1"
              checked={tipo === t.value}
              onChange={() => {
                setTipo(t.value);
                setMotivo("");
              }}
            />
            <span>
              <span className="font-medium text-navy-900">{t.label}</span>
              <span className="block text-navy-500">{t.ayuda}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <Input label="Cantidad" inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} />

      {tipo === "MERMA" ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-navy-900">
          Motivo
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className={CAMPO}>
            <option value="">Elegí un motivo…</option>
            {MOTIVOS_MERMA.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <Input label="Detalle (opcional)" value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} hint="Por ejemplo: proveedor o número de remito." />
      )}

      {esProducto && tipo === "ENTRADA" && (
        <div className="flex flex-col gap-3 rounded-lg border border-surface-border p-3">
          <label className="flex items-center gap-2 text-sm text-navy-700">
            <input type="checkbox" checked={conLote} onChange={(e) => setConLote(e.target.checked)} />
            Ingresa como lote con vencimiento
          </label>
          {conLote && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Código de lote" value={codigo} maxLength={50} onChange={(e) => setCodigo(e.target.value)} />
              <Input label="Vence el" type="date" value={vence} onChange={(e) => setVence(e.target.value)} />
            </div>
          )}
        </div>
      )}

      {esProducto && tipo !== "ENTRADA" && lotes.length > 0 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-navy-900">
          Lote
          <select value={loteId} onChange={(e) => setLoteId(e.target.value)} className={CAMPO}>
            <option value="">{resta ? "Automático (primero el que vence antes)" : "Sin lote"}</option>
            {lotes.map((l) => (
              <option key={l.id} value={l.id}>
                {l.codigo_lote} · vence {fecha(l.fecha_vencimiento)} · {fmt(l.stock_disponible)} disp.
                {l.vencido ? " (vencido)" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
    </EntityFormModal>
  );
}
