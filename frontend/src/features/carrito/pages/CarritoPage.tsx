import { useEffect } from "react";
import { useQueries } from "@tanstack/react-query";
import { Link } from "react-router";

import { productosApi } from "@/shared/api/productosApi";
import { EstadoVacio } from "@/shared/components/EstadoVacio";
import { formatearPrecio } from "@/shared/lib/format";
import { Badge } from "@/shared/ui/Badge";
import { useAuthStore } from "@/store/authStore";
import { CANTIDAD_MAXIMA, useCartStore } from "@/store/cartStore";


const PASO =
  "grid h-9 w-9 place-items-center rounded-lg border border-surface-border bg-surface text-lg text-navy-900 hover:bg-surface-muted disabled:opacity-40";

/** Carrito: se arma sin sesión; para confirmar el pedido sí hace falta ingresar. */
export default function CarritoPage() {
  const status = useAuthStore((s) => s.status);
  const hasRole = useAuthStore((s) => s.hasRole);
  const lineas = useCartStore((s) => s.lineas);
  const total = useCartStore((s) => s.total());
  const cambiarCantidad = useCartStore((s) => s.cambiarCantidad);
  const quitar = useCartStore((s) => s.quitar);
  const vaciar = useCartStore((s) => s.vaciar);
  const sincronizarPrecio = useCartStore((s) => s.sincronizarPrecio);
  const confirmarPrecio = useCartStore((s) => s.confirmarPrecio);

  // Vuelve a pedir cada producto para ver si cambió de precio o dejó de estar disponible.
  // Usa la misma clave que el detalle del catálogo, así comparten caché.
  const consultas = useQueries({
    queries: lineas.map((l) => ({
      queryKey: ["productos", "detalle", l.productoId],
      queryFn: () => productosApi.detalle(l.productoId),
      retry: false,
    })),
  });

  // Si el precio del backend es otro, lo actualizamos y avisamos en la línea.
  const firma = consultas.map((c) => c.data?.precio_base ?? "").join("|");
  useEffect(() => {
    consultas.forEach((c, i) => {
      const linea = lineas[i];
      if (c.data && linea && Number(c.data.precio_base) !== linea.precio) {
        sincronizarPrecio(linea.clave, Number(c.data.precio_base));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  // Unidades pedidas por producto (puede haber varias líneas con distintas exclusiones).
  const pedidasPorProducto = new Map<number, number>();
  for (const l of lineas) {
    pedidasPorProducto.set(l.productoId, (pedidasPorProducto.get(l.productoId) ?? 0) + l.cantidad);
  }

  /** Motivo por el que una línea no se puede pedir (o null si está bien). */
  const problemas = lineas.map((l, i) => {
    const c = consultas[i];
    if (!c || c.isLoading) return null;
    if (c.isError) return "Este producto ya no está en el menú. Quitalo para continuar.";
    if (c.data && !c.data.disponible) return "Este producto no está disponible ahora. Quitalo para continuar.";
    if (c.data) {
      const stock = Math.floor(Number(c.data.stock_disponible));
      if (stock <= 0) return "Se quedó sin stock. Quitalo para continuar.";
      if ((pedidasPorProducto.get(l.productoId) ?? 0) > stock)
        return `Solo quedan ${stock} disponibles: bajá la cantidad.`;
    }
    return null;
  });
  const hayProblemas = problemas.some(Boolean);
  const cargando = consultas.some((c) => c.isLoading);
  const esCliente = hasRole("CLIENT");

  return (
    <>

      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <Link
          to="/catalogo"
          className="self-start rounded-md text-sm font-medium text-accent-700 hover:underline"
        >
          ← Seguir comprando
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-navy-900">Tu carrito</h1>
          {lineas.length > 0 && (
            <button
              type="button"
              onClick={vaciar}
              className="rounded-md px-3 py-2 text-sm font-medium text-danger-600 hover:bg-surface"
            >
              Vaciar carrito
            </button>
          )}
        </div>

        {lineas.length === 0 ? (
          <div className="rounded-xl border border-surface-border bg-surface">
            <EstadoVacio
              titulo="Tu carrito está vacío"
              descripcion="Elegí algo rico del menú y agregalo."
            />
            <div className="flex justify-center pb-6">
              <Link
                to="/catalogo"
                className="inline-flex h-10 items-center rounded-lg bg-accent-700 px-5 text-sm font-semibold text-white hover:bg-accent-800"
              >
                Ver el menú
              </Link>
            </div>
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {lineas.map((l, i) => {
                const problema = problemas[i];
                return (
                  <li
                    key={l.clave}
                    className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-3 sm:p-4"
                  >
                    <div className="flex gap-3">
                      {l.imagenUrl ? (
                        <img
                          src={l.imagenUrl}
                          alt=""
                          className={`size-16 shrink-0 rounded-lg object-cover sm:size-20 ${
                            problema ? "opacity-50" : ""
                          }`}
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className="size-16 shrink-0 rounded-lg bg-surface-muted sm:size-20"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-navy-900">{l.nombre}</p>
                        {l.exclusiones.length > 0 && (
                          <p className="text-sm text-navy-500">
                            Sin {l.exclusiones.map((e) => e.nombre).join(", ")}
                          </p>
                        )}
                        <p className="text-sm text-navy-700">
                          {formatearPrecio(l.precio)} c/u
                        </p>
                      </div>
                      <p className="shrink-0 font-bold text-navy-900">
                        {formatearPrecio(l.precio * l.cantidad)}
                      </p>
                    </div>

                    {problema && (
                      <p
                        role="alert"
                        className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-red-800"
                      >
                        {problema}
                      </p>
                    )}

                    {l.precioAnterior !== null && !problema && (
                      <p
                        role="status"
                        className="flex flex-wrap items-center gap-2 rounded-lg bg-surface-muted px-3 py-2 text-sm text-navy-700"
                      >
                        <Badge tone="accent">Precio actualizado</Badge>
                        Antes {formatearPrecio(l.precioAnterior)}, ahora{" "}
                        {formatearPrecio(l.precio)}.
                        <button
                          type="button"
                          onClick={() => confirmarPrecio(l.clave)}
                          className="font-medium text-accent-700 hover:underline"
                        >
                          Entendido
                        </button>
                      </p>
                    )}

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Una unidad menos"
                          className={PASO}
                          onClick={() => cambiarCantidad(l.clave, l.cantidad - 1)}
                        >
                          −
                        </button>
                        <span
                          aria-live="polite"
                          className="min-w-8 text-center font-semibold text-navy-900"
                        >
                          {l.cantidad}
                        </span>
                        <button
                          type="button"
                          aria-label="Una unidad más"
                          className={PASO}
                          disabled={l.cantidad >= CANTIDAD_MAXIMA}
                          onClick={() => cambiarCantidad(l.clave, l.cantidad + 1)}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => quitar(l.clave)}
                        className="rounded-md px-3 py-2 text-sm font-medium text-danger-600 hover:bg-surface-muted"
                      >
                        Quitar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <section className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between text-lg">
                <span className="font-semibold text-navy-900">Subtotal</span>
                <span className="font-bold text-navy-900">
                  {formatearPrecio(total)}
                </span>
              </div>
              <p className="text-sm text-navy-500">
                El envío y el total final se calculan al confirmar el pedido.
              </p>

              {status !== "authenticated" ? (
                <Link
                  to="/login"
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-accent-700 px-5 text-sm font-semibold text-white hover:bg-accent-800"
                >
                  Ingresá para continuar
                </Link>
              ) : !esCliente ? (
                <p className="rounded-lg bg-surface-muted px-3 py-2 text-sm text-navy-700">
                  Solo las cuentas de cliente pueden hacer pedidos.
                </p>
              ) : hayProblemas || cargando ? (
                <button
                  type="button"
                  disabled
                  className="h-11 cursor-not-allowed rounded-lg bg-navy-300 px-5 text-sm font-semibold text-navy-700"
                >
                  {cargando ? "Revisando tu carrito…" : "Quitá los productos con problemas"}
                </button>
              ) : (
                <Link
                  to="/checkout"
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-accent-700 px-5 text-sm font-semibold text-white hover:bg-accent-800"
                >
                  Continuar con el pedido
                </Link>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}
