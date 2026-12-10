import { useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router";

import { useEstadoLocal, useHorarios } from "@/features/configuracion/hooks/useLocal";
import { useDirecciones } from "@/features/direcciones/hooks/useDirecciones";
import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { formatearApertura, formatearPrecio, resumirHorarios } from "@/shared/lib/format";
import { mensajeError } from "@/shared/lib/mensajeError";
import { useAuthStore } from "@/store/authStore";
import { useCartStore } from "@/store/cartStore";
import { type ModoEntrega, usePaymentStore } from "@/store/paymentStore";

import { useCotizacion, useCrearPedido, useFormasDePago } from "../hooks/usePedidos";
import type { ItemPedidoInput } from "../types/pedidos";

// Opción elegible: borde suave en reposo; la elegida se marca con el naranja de la marca.
// El foco de teclado se ve en toda la tarjeta, no solo en el radio.
const OPCION =
  "group flex cursor-pointer items-start gap-3 rounded-xl border border-surface-border p-3 text-sm transition-colors hover:border-navy-300 has-[:checked]:border-accent-700 has-[:checked]:bg-accent-50 has-[:checked]:ring-1 has-[:checked]:ring-accent-700 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-700";
// Descripción dentro de una opción: un tono más oscura sobre el fondo de la elegida.
const DETALLE = "block text-navy-500 group-has-[:checked]:text-navy-700";
const TARJETA = "flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-4";
const LEYENDA = "mb-3 font-semibold text-navy-900";
const BOTON_CONFIRMAR =
  "h-11 rounded-lg bg-accent-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 disabled:cursor-not-allowed disabled:bg-navy-300 disabled:text-navy-700";

/**
 * Qué implica cada forma de pago. El pedido se prepara recién cuando el local
 * registra el pago, así que con envío el efectivo obliga a pasar por el local.
 */
function detallePago(codigo: string, modo: ModoEntrega): string | null {
  if (codigo === "TRANSFERENCIA") return "Al confirmar, el local te contacta con los datos para transferir.";
  if (codigo === "EFECTIVO")
    return modo === "ENVIO"
      ? "Tenés que acercarte al local a pagar antes de que lo preparen y te lo envíen."
      : "Pagás en efectivo al llegar al local.";
  return null;
}

/** Qué pasa después de confirmar, según cómo recibe y cómo paga. */
function despuesDeConfirmar(modo: ModoEntrega, formaPago: string | null, contacto: string | null): string {
  const final = modo === "ENVIO" ? "lo preparan y te lo envían" : "lo preparan para que lo retires";
  if (formaPago === "TRANSFERENCIA")
    return `El local te contacta${contacto ? ` (${contacto})` : ""} con los datos para transferir. Cuando registra la transferencia, ${final}.`;
  if (formaPago === "EFECTIVO")
    return modo === "ENVIO"
      ? `Primero pagás en efectivo en el local. Cuando registran el pago, ${final}.`
      : "Pagás en efectivo al llegar al local y ahí lo empiezan a preparar.";
  return "Tu pedido queda pendiente hasta que el local registra el pago. Después lo empiezan a preparar.";
}

/** Pasos que se muestran en /success. */
function pasosSiguientes(
  modo: ModoEntrega,
  formaPago: string,
  contacto: string | null,
  direccionLocal: string | null,
  direccionEnvio: string | null,
): string[] {
  const pago =
    formaPago === "TRANSFERENCIA"
      ? `El local te contacta${contacto ? ` (${contacto})` : ""} con los datos para transferir. Hacé la transferencia.`
      : `Pagá en efectivo en el local${direccionLocal ? ` (${direccionLocal})` : ""}.`;
  const entrega =
    modo === "ENVIO"
      ? `Te lo envían${direccionEnvio ? ` a ${direccionEnvio}` : ""}.`
      : `Lo retirás en el local${direccionLocal && formaPago !== "EFECTIVO" ? ` (${direccionLocal})` : ""}.`;
  return [pago, "Cuando el local registra el pago, empieza a prepararlo.", entrega];
}

/** Checkout: cómo recibís el pedido, cómo pagás y confirmación. Solo clientes. */
export default function CheckoutPage() {
  const navigate = useNavigate();
  const lineas = useCartStore((s) => s.lineas);
  const vaciarCarrito = useCartStore((s) => s.vaciar);
  const usuario = useAuthStore((s) => s.usuario);
  const contacto = usuario?.telefono || usuario?.email || null;

  const modo = usePaymentStore((s) => s.modo);
  const direccionId = usePaymentStore((s) => s.direccionId);
  const formaPago = usePaymentStore((s) => s.formaPago);
  const notas = usePaymentStore((s) => s.notas);
  const { setModo, setDireccion, setFormaPago, setNotas } = usePaymentStore.getState();

  const { data: direcciones } = useDirecciones();
  const { data: formas } = useFormasDePago();
  const { data: datosLocal } = useEstadoLocal();
  const { data: franjas } = useHorarios();
  const horarios = franjas ? resumirHorarios(franjas) : [];
  const crear = useCrearPedido();

  // Lo que se manda al backend: producto, cantidad y exclusiones de cada línea.
  const items: ItemPedidoInput[] = useMemo(
    () =>
      lineas.map((l) => ({
        producto_id: l.productoId,
        cantidad: l.cantidad,
        exclusiones: l.exclusiones.map((e) => e.id),
      })),
    [lineas],
  );

  // Con envío conviene transferir (el efectivo obliga a pasar por el local): va primero.
  const formasOrdenadas = useMemo(() => {
    if (!formas || modo !== "ENVIO") return formas;
    return [...formas].sort((a, b) => Number(b.codigo === "TRANSFERENCIA") - Number(a.codigo === "TRANSFERENCIA"));
  }, [formas, modo]);

  // Valores por defecto: la dirección principal y la primera forma de pago.
  useEffect(() => {
    if (direccionId === null && direcciones && direcciones.length > 0) {
      setDireccion((direcciones.find((d) => d.es_principal) ?? direcciones[0]).id);
    }
  }, [direcciones, direccionId, setDireccion]);
  useEffect(() => {
    if (formaPago === null && formasOrdenadas && formasOrdenadas.length > 0) setFormaPago(formasOrdenadas[0].codigo);
  }, [formasOrdenadas, formaPago, setFormaPago]);

  const idEnvio = modo === "ENVIO" ? direccionId : null;
  const {
    data: cotizacion,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    isPlaceholderData,
  } = useCotizacion(items, idEnvio);
  // Mientras llega la cotización de esta dirección, los importes viejos no valen.
  const calculando = isLoading || isPlaceholderData;

  if (lineas.length === 0) {
    return (
      <div className="rounded-xl border border-surface-border bg-surface">
        <EstadoVacio titulo="Tu carrito está vacío" descripcion="Agregá productos para hacer un pedido." />
        <div className="flex justify-center pb-6">
          <Link
            to="/catalogo"
            className="inline-flex h-10 items-center rounded-lg bg-accent-700 px-5 text-sm font-semibold text-white hover:bg-accent-800"
          >
            Ver el menú
          </Link>
        </div>
      </div>
    );
  }

  const envio = cotizacion?.envio ?? null;
  const subtotal = Number(cotizacion?.subtotal ?? 0);
  const costoEnvio = modo === "ENVIO" && envio?.costo_envio ? Number(envio.costo_envio) : 0;
  const total = subtotal + costoEnvio;
  // Con envío sin cotizar (sin dirección, fuera de zona, sin ubicación) el total no es real.
  const totalSinDefinir = modo === "ENVIO" && (direccionId === null || !envio?.cubierta);

  const local = cotizacion?.local ?? null;
  const cerrado = local !== null && !local.abierto;
  const apertura = local?.proxima_apertura ? formatearApertura(local.proxima_apertura) : null;

  // Por qué no se puede confirmar todavía (o null). El detalle de cada caso ya está
  // en su lugar (aviso de cierre arriba, cobertura en la tarjeta de entrega): acá va
  // solo una indicación breve y neutra, junto al botón.
  let bloqueo: string | null = null;
  if (cerrado) {
    bloqueo = "Vas a poder confirmar cuando abra el local.";
  } else if (modo === "ENVIO" && direccionId === null) {
    bloqueo = "Elegí una dirección o cambiá a retiro en el local.";
  } else if (modo === "ENVIO" && envio && !envio.cubierta) {
    bloqueo = "Revisá la dirección de envío.";
  } else if (!formaPago) {
    bloqueo = "Elegí una forma de pago.";
  }
  const deshabilitado = Boolean(bloqueo) || calculando || isError || !cotizacion || crear.isPending;
  const describe = bloqueo && !isError ? "motivo-bloqueo" : undefined;

  function confirmar() {
    if (bloqueo || !formaPago) return;
    const datos = {
      items,
      forma_pago_codigo: formaPago,
      direccion_id: idEnvio,
      notas: notas.trim() || null,
    };
    const direccionEnvio = direcciones?.find((d) => d.id === idEnvio)?.linea1 ?? null;
    // Mismo pedido que el intento anterior → misma clave: reintentar no lo duplica.
    const clave = usePaymentStore.getState().obtenerClave(JSON.stringify(datos));
    crear.mutate(
      { clave, datos },
      {
        onSuccess: (pedido) => {
          vaciarCarrito();
          usePaymentStore.getState().reiniciar();
          navigate("/success", {
            replace: true,
            state: {
              title: `¡Pedido #${pedido.id} creado!`,
              estado: "Pendiente de pago",
              message: `Total ${formatearPrecio(pedido.total)}.`,
              pasos: pasosSiguientes(
                modo,
                datos.forma_pago_codigo,
                contacto,
                datosLocal?.direccion ?? null,
                direccionEnvio,
              ),
              to: `/mis-pedidos/${pedido.id}`,
              cta: "Seguir mi pedido",
              marco: "checkout",
            },
          });
        },
        onError: (e) =>
          navigate("/error", {
            state: {
              title: "No pudimos crear tu pedido",
              message: mensajeError(e),
              to: "/checkout",
              cta: "Volver a tu pedido",
              marco: "checkout",
            },
          }),
      },
    );
  }

  const textoTotal = calculando || !cotizacion ? "…" : totalSinDefinir ? "A definir" : formatearPrecio(total);

  return (
    // En celular queda lugar abajo para la barra fija con el total y el botón.
    <div className="flex flex-col gap-4 pb-32 lg:pb-0">
      <h1 className="text-2xl font-bold text-navy-900">Confirmá tu pedido</h1>

      {cerrado && (
        <div role="status" className="rounded-xl border border-accent-100 bg-accent-50 px-4 py-3 text-sm text-navy-900">
          <p className="font-semibold">El local está cerrado ahora</p>
          <p className="text-navy-700">
            {apertura ? `Abre ${apertura}. ` : ""}
            Podés dejar el pedido armado y confirmarlo cuando abra.
          </p>
          {local?.motivo && <p className="text-navy-700">{local.motivo}</p>}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-4">
          {/* 1. Cómo lo recibís */}
          <section className={TARJETA}>
            <fieldset className="flex flex-col gap-3">
              <legend className={LEYENDA}>¿Cómo lo recibís?</legend>
              <label className={OPCION}>
                <input type="radio" name="modo" className="mt-1" checked={modo === "RETIRO"} onChange={() => setModo("RETIRO")} />
                <span>
                  <span className="font-medium text-navy-900">Retiro en el local</span>
                  <span className={DETALLE}>Sin costo de envío.</span>
                </span>
              </label>
              <label className={OPCION}>
                <input type="radio" name="modo" className="mt-1" checked={modo === "ENVIO"} onChange={() => setModo("ENVIO")} />
                <span>
                  <span className="font-medium text-navy-900">Envío a domicilio</span>
                  <span className={DETALLE}>El costo depende de la distancia.</span>
                </span>
              </label>
            </fieldset>

            {modo === "RETIRO" && (datosLocal?.direccion || horarios.length > 0) && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-surface-border pt-3 text-sm">
                {datosLocal?.direccion && (
                  <>
                    <dt className="text-navy-500">Dónde</dt>
                    <dd className="text-navy-900">{datosLocal.direccion}</dd>
                  </>
                )}
                {horarios.length > 0 && (
                  <>
                    <dt className="text-navy-500">Horario</dt>
                    <dd className="text-navy-900">
                      {horarios.map((h) => (
                        <span key={h.dias} className="block">
                          {h.dias}, de {h.horas}
                        </span>
                      ))}
                    </dd>
                  </>
                )}
              </dl>
            )}

            {modo === "ENVIO" && (
              <fieldset className="flex flex-col gap-2 border-t border-surface-border pt-3">
                <legend className="sr-only">Dirección de entrega</legend>
                {direcciones && direcciones.length === 0 && (
                  <p className="text-sm text-navy-700">
                    Todavía no tenés direcciones.{" "}
                    <Link to="/direcciones" className="font-medium text-accent-700 hover:underline">
                      Agregá una
                    </Link>
                    .
                  </p>
                )}
                {direcciones?.map((d) => (
                  <label key={d.id} className={OPCION}>
                    <input
                      type="radio"
                      name="direccion"
                      className="mt-1"
                      checked={direccionId === d.id}
                      onChange={() => setDireccion(d.id)}
                    />
                    <span>
                      <span className="font-medium text-navy-900">{d.alias ?? d.linea1}</span>
                      <span className="block text-navy-700">
                        {d.linea1}
                        {d.linea2 ? `, ${d.linea2}` : ""}
                      </span>
                      {(d.lat === null || d.lng === null) && (
                        <span className="block text-xs text-danger-600">Sin ubicación guardada</span>
                      )}
                    </span>
                  </label>
                ))}
                {direcciones && direcciones.length > 0 && (
                  <Link to="/direcciones" className="text-sm font-medium text-accent-700 hover:underline">
                    Administrar mis direcciones
                  </Link>
                )}
                {envio && !envio.cubierta && (
                  <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">
                    {envio.motivo}
                    {envio.motivo?.includes("ubicación") && (
                      <>
                        {/[.!?]$/.test(envio.motivo) ? " " : ". "}
                        Editá la dirección y tocá <strong>Usar mi ubicación</strong>.
                      </>
                    )}
                  </p>
                )}
              </fieldset>
            )}
          </section>

          {/* 2. Forma de pago */}
          <section className={TARJETA}>
            <fieldset className="flex flex-col gap-3">
              <legend className={LEYENDA}>Forma de pago</legend>
              {formasOrdenadas?.map((f) => {
                const detalle = detallePago(f.codigo, modo);
                const recomendada = modo === "ENVIO" && f.codigo === "TRANSFERENCIA";
                return (
                  <label key={f.codigo} className={OPCION}>
                    <input
                      type="radio"
                      name="pago"
                      className="mt-1"
                      checked={formaPago === f.codigo}
                      onChange={() => setFormaPago(f.codigo)}
                    />
                    <span>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-navy-900">{f.nombre}</span>
                        {recomendada && (
                          <span className="rounded-full bg-accent-100 px-2 py-0.5 text-xs font-semibold text-accent-800">
                            Recomendada para envíos
                          </span>
                        )}
                      </span>
                      {detalle && <span className={DETALLE}>{detalle}</span>}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          </section>

          {/* 3. Notas */}
          <section className={TARJETA}>
            <label htmlFor="notas" className="font-semibold text-navy-900">
              Notas para el local <span className="font-normal text-navy-500">(opcional)</span>
            </label>
            <textarea
              id="notas"
              rows={3}
              maxLength={500}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Por ejemplo: tocar timbre dos veces."
              className="rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm placeholder:text-navy-500 focus-visible:ring-2 focus-visible:ring-accent-600 focus-visible:outline-none"
            />
          </section>
        </div>

        {/* Resumen */}
        <aside className={`${TARJETA} h-fit lg:sticky lg:top-4`}>
          <h2 className="font-semibold text-navy-900">Tu pedido</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {lineas.map((l) => (
              <li key={l.clave} className="flex justify-between gap-3">
                <span className="text-navy-700">
                  {l.cantidad} × {l.nombre}
                  {l.exclusiones.length > 0 && (
                    <span className="block text-xs text-navy-500">
                      Sin {l.exclusiones.map((e) => e.nombre).join(", ")}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-navy-900">{formatearPrecio(l.precio * l.cantidad)}</span>
              </li>
            ))}
          </ul>

          <dl
            aria-busy={calculando}
            className="flex flex-col gap-1 border-t border-surface-border pt-3 text-sm tabular-nums"
          >
            <div className="flex justify-between">
              <dt className="text-navy-500">Subtotal</dt>
              <dd className="text-navy-900">{isLoading || !cotizacion ? "…" : formatearPrecio(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-navy-500">Envío</dt>
              <dd className="text-navy-900">
                {modo === "RETIRO"
                  ? "Sin costo"
                  : calculando
                    ? "Calculando…"
                    : envio?.costo_envio
                      ? formatearPrecio(envio.costo_envio)
                      : "—"}
              </dd>
            </div>
            <div className="flex justify-between pt-1 text-lg font-bold">
              <dt className="text-navy-900">Total</dt>
              <dd className={totalSinDefinir && !calculando ? "text-navy-500" : "text-navy-900"}>{textoTotal}</dd>
            </div>
          </dl>

          {isError && (
            <div role="alert" className="flex flex-col gap-2 rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800">
              <p>No pudimos calcular el total. {mensajeError(error)}</p>
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="h-9 self-start rounded-lg border border-red-800/30 bg-surface px-3 font-semibold text-red-800 hover:bg-danger-50 disabled:opacity-60"
              >
                {isFetching ? "Reintentando…" : "Reintentar"}
              </button>
            </div>
          )}
          {bloqueo && !isError && (
            <p id="motivo-bloqueo" className="rounded-lg bg-surface-muted px-3 py-2 text-sm text-navy-700">
              {bloqueo}
            </p>
          )}

          <p className="text-sm text-navy-700">
            <span className="font-semibold text-navy-900">Después de confirmar: </span>
            {despuesDeConfirmar(modo, formaPago, contacto)}
          </p>

          {/* En escritorio el botón vive en el resumen; en celular, en la barra fija. */}
          <button
            type="button"
            onClick={confirmar}
            disabled={deshabilitado}
            aria-describedby={describe}
            className={`${BOTON_CONFIRMAR} hidden lg:block`}
          >
            {crear.isPending ? "Creando pedido…" : "Confirmar pedido"}
          </button>
        </aside>
      </div>

      {/* Barra fija en celular: el total y la acción siempre a mano. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-surface-border bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-navy-500">Total</p>
            <p
              className={`truncate text-lg font-bold tabular-nums ${totalSinDefinir && !calculando ? "text-navy-500" : "text-navy-900"}`}
            >
              {textoTotal}
            </p>
          </div>
          <button
            type="button"
            onClick={confirmar}
            disabled={deshabilitado}
            aria-describedby={describe}
            className={`${BOTON_CONFIRMAR} shrink-0`}
          >
            {crear.isPending ? "Creando pedido…" : "Confirmar pedido"}
          </button>
        </div>
        {bloqueo && !isError && <p className="mx-auto mt-1 max-w-5xl text-xs text-navy-700">{bloqueo}</p>}
      </div>
    </div>
  );
}
