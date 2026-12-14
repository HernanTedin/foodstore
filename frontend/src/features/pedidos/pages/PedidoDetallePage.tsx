import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { Skeleton } from "@/shared/components/Skeleton";
import { formatearPrecio } from "@/shared/lib/format";
import { mensajeError } from "@/shared/lib/mensajeError";
import { useEstadoLocal } from "@/shared/hooks/useLocalPublico";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

import { CancelarPedidoModal } from "../components/CancelarPedidoModal";
import { EstadoBadge } from "../components/EstadoBadge";
import { usePedidoAcciones, usePedidoDetalle } from "../hooks/usePedidos";
import {
  clientePuedeCancelar,
  esTerminal,
  etiquetaEstado,
  formatearFecha,
  NOMBRE_FORMA_PAGO,
  numeroWhatsApp,
  siguienteEstado,
} from "@/shared/lib/estadosPedido";

const TARJETA = "flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-4";

/**
 * Detalle de un pedido. La misma pantalla sirve para el cliente (/mis-pedidos/:id)
 * y para el personal (/pedidos/:id); cambian las acciones disponibles.
 */
export default function PedidoDetallePage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const hasRole = useAuthStore((s) => s.hasRole);
  const openConfirm = useUiStore((s) => s.openConfirm);
  const esPersonal = hasRole("ADMIN", "PEDIDOS");
  const volverA = esPersonal ? "/pedidos" : "/mis-pedidos";

  const { data: p, isLoading, isError } = usePedidoDetalle(id);
  const { cancelar, cambiarEstado, registrarPago } = usePedidoAcciones();
  const [cancelando, setCancelando] = useState(false);
  const { data: local } = useEstadoLocal();

  function resultado(ok: boolean, title: string, message: string) {
    navigate(ok ? "/success" : "/error", {
      state: { title, message, to: `${volverA}/${id}`, cta: "Volver al pedido" },
    });
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (isError || !p) {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">
          No encontramos este pedido.
        </p>
        <Link to={volverA} className="text-sm font-medium text-accent-700 hover:underline">
          Volver
        </Link>
      </div>
    );
  }

  const siguiente = siguienteEstado(p.estado);
  const puedeCancelar = esPersonal ? !esTerminal(p.estado) : clientePuedeCancelar(p.estado);

  function confirmarPago() {
    if (!p) return;
    // Una clave por intento: si la red falla y se reintenta, no se cobra dos veces.
    const clave = crypto.randomUUID();
    openConfirm({
      title: `Registrar pago del pedido #${p.id}`,
      message: `Confirmá que cobraste ${formatearPrecio(p.total)} en ${(
        NOMBRE_FORMA_PAGO[p.forma_pago_codigo] ?? p.forma_pago_codigo
      ).toLowerCase()}. El pedido pasa a Confirmado.`,
      confirmLabel: "Registrar pago",
      onConfirm: async () => {
        try {
          await registrarPago.mutateAsync({ id: p.id, monto: p.total, clave });
          resultado(true, "Pago registrado", `El pedido #${p.id} quedó confirmado.`);
        } catch (e) {
          resultado(false, "No se pudo registrar el pago", mensajeError(e));
        }
      },
    });
  }

  function confirmarAvance() {
    if (!p || !siguiente) return;
    const nombre = etiquetaEstado(siguiente, p.es_retiro);
    openConfirm({
      title: `Pasar a "${nombre}"`,
      message: `El pedido #${p.id} va a quedar como "${nombre}".`,
      confirmLabel: "Confirmar",
      onConfirm: async () => {
        try {
          await cambiarEstado.mutateAsync({ id: p.id, estado: siguiente });
          resultado(true, "Estado actualizado", `El pedido #${p.id} ahora está "${nombre}".`);
        } catch (e) {
          resultado(false, "No se pudo cambiar el estado", mensajeError(e));
        }
      },
    });
  }

  function hacerCancelacion(motivo: string) {
    if (!p) return;
    cancelar.mutate(
      { id: p.id, motivo },
      {
        onSuccess: () => {
          setCancelando(false);
          resultado(true, "Pedido cancelado", `El pedido #${p.id} quedó cancelado.`);
        },
        onError: (e) => {
          setCancelando(false);
          resultado(false, "No se pudo cancelar", mensajeError(e));
        },
      },
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <Link to={volverA} className="text-sm font-medium text-accent-700 hover:underline">
        ← {esPersonal ? "Pedidos" : "Mis pedidos"}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-navy-900">Pedido #{p.id}</h1>
          <EstadoBadge estado={p.estado} esRetiro={p.es_retiro} />
        </div>
        <p className="text-sm text-navy-500">{formatearFecha(p.created_at)}</p>
      </div>

      {/* Acciones disponibles según el rol y el estado */}
      {(puedeCancelar || (esPersonal && (p.estado === "PENDIENTE" || siguiente))) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {esPersonal && p.estado === "PENDIENTE" && (
            <button
              type="button"
              onClick={confirmarPago}
              className="h-11 rounded-lg bg-accent-600 px-5 text-sm font-semibold text-white hover:bg-accent-700"
            >
              Registrar pago
            </button>
          )}
          {esPersonal && siguiente && (
            <button
              type="button"
              onClick={confirmarAvance}
              className="h-11 rounded-lg bg-accent-600 px-5 text-sm font-semibold text-white hover:bg-accent-700"
            >
              Pasar a "{etiquetaEstado(siguiente, p.es_retiro)}"
            </button>
          )}
          {puedeCancelar && (
            <button
              type="button"
              onClick={() => setCancelando(true)}
              className="h-11 rounded-lg border border-surface-border bg-surface px-5 text-sm font-medium text-danger-600 hover:bg-surface-muted"
            >
              Cancelar pedido
            </button>
          )}
        </div>
      )}

      {!esPersonal && p.estado === "PENDIENTE" && (
        <p className="rounded-lg bg-surface px-3 py-2 text-sm text-navy-700">
          El local prepara tu pedido cuando registra el pago. Esta pantalla se actualiza sola.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <div className="flex flex-col gap-4">
          {/* Productos */}
          <section className={TARJETA}>
            <h2 className="font-semibold text-navy-900">Productos</h2>
            <ul className="flex flex-col divide-y divide-surface-border">
              {p.lineas.map((l) => (
                <li key={l.id} className="flex justify-between gap-3 py-2 text-sm">
                  <span className="text-navy-700">
                    {l.cantidad} × {l.nombre}
                    {l.exclusiones.length > 0 && (
                      <span className="block font-medium text-danger-600">
                        Sin {l.exclusiones.map((e) => e.nombre.toLowerCase()).join(", ")}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-navy-900">{formatearPrecio(l.subtotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-1 border-t border-surface-border pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-navy-500">Subtotal</dt>
                <dd>{formatearPrecio(p.subtotal)}</dd>
              </div>
              {Number(p.descuento) > 0 && (
                <div className="flex justify-between">
                  <dt className="text-navy-500">Descuento</dt>
                  <dd>−{formatearPrecio(p.descuento)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-navy-500">Envío</dt>
                <dd>{p.es_retiro ? "Sin costo" : formatearPrecio(p.costo_envio)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-lg font-bold">
                <dt>Total</dt>
                <dd>{formatearPrecio(p.total)}</dd>
              </div>
            </dl>
          </section>

          {/* Historial */}
          <section className={TARJETA}>
            <h2 className="font-semibold text-navy-900">Seguimiento</h2>
            <ol className="flex flex-col gap-3 border-l-2 border-surface-border pl-4">
              {p.historial.map((h, i) => (
                <li key={i} className="relative text-sm">
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 -left-[1.3rem] size-2.5 rounded-full bg-navy-900"
                  />
                  <p className="font-medium text-navy-900">
                    {etiquetaEstado(h.estado_hasta, p.es_retiro)}
                  </p>
                  <p className="text-navy-500">{formatearFecha(h.created_at)}</p>
                  {h.motivo && <p className="text-navy-700">Motivo: {h.motivo}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className={TARJETA}>
            <h2 className="font-semibold text-navy-900">Entrega</h2>
            <p className="text-sm text-navy-700">
              {p.es_retiro ? "Retiro en el local" : (p.direccion ?? "Envío a domicilio")}
            </p>
            {p.notas && (
              <p className="text-sm text-navy-700">
                <span className="font-medium text-navy-900">Notas:</span> {p.notas}
              </p>
            )}
          </section>

          <section className={TARJETA}>
            <h2 className="font-semibold text-navy-900">Pago</h2>
            <p className="text-sm text-navy-700">
              {NOMBRE_FORMA_PAGO[p.forma_pago_codigo] ?? p.forma_pago_codigo}
            </p>
            <p className="text-sm text-navy-700">
              {p.pago
                ? `Pagado el ${formatearFecha(p.pago.created_at)}`
                : p.estado === "CANCELADO"
                  ? "Sin pago"
                  : "Pendiente"}
            </p>
          </section>

          {esPersonal && (
            <section className={TARJETA}>
              <h2 className="font-semibold text-navy-900">Cliente</h2>
              <p className="text-sm text-navy-700">
                {p.cliente.nombre} {p.cliente.apellido}
              </p>
              <a
                href={`mailto:${p.cliente.email}`}
                className="text-sm break-all text-accent-700 hover:underline"
              >
                {p.cliente.email}
              </a>
              {p.cliente.telefono ? (
                <>
                  <a href={`tel:${p.cliente.telefono.replace(/[^\d+]/g, "")}`} className="text-sm text-accent-700 hover:underline">
                    {p.cliente.telefono}
                  </a>
                  {(() => {
                    const numero = numeroWhatsApp(p.cliente.telefono);
                    if (!numero) return null;
                    // Mensaje armado: el local solo tiene que agregar el alias o CBU si es transferencia.
                    const texto =
                      `Hola ${p.cliente.nombre}, te escribimos de ${local?.nombre ?? "Food Store"} por tu pedido #${p.id} ` +
                      `(total ${formatearPrecio(p.total)}).` +
                      (p.forma_pago_codigo === "TRANSFERENCIA" && !p.pago ? " Te pasamos los datos para la transferencia: " : "");
                    return (
                      <a
                        href={`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center justify-center rounded-lg bg-success-600 px-4 text-sm font-semibold text-white hover:opacity-90"
                      >
                        Escribir por WhatsApp
                      </a>
                    );
                  })()}
                </>
              ) : (
                <p className="text-sm text-navy-500">No cargó teléfono.</p>
              )}
            </section>
          )}
        </aside>
      </div>

      {cancelando && (
        <CancelarPedidoModal
          pedidoId={p.id}
          enviando={cancelar.isPending}
          onConfirmar={hacerCancelacion}
          onClose={() => setCancelando(false)}
        />
      )}
    </div>
  );
}
