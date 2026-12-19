import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Un ingrediente que el cliente pidió sacar ("sin cebolla"). */
export interface Exclusion {
  id: number;
  nombre: string;
}

export interface LineaCarrito {
  /** Identifica la línea: mismo producto + mismas exclusiones = misma línea. */
  clave: string;
  productoId: number;
  nombre: string;
  imagenUrl: string | null;
  /** Precio referencial: el definitivo se calcula al crear el pedido. */
  precio: number;
  /** Si el precio cambió desde que se agregó, acá queda el anterior para avisar. */
  precioAnterior: number | null;
  cantidad: number;
  exclusiones: Exclusion[];
}

export type NuevaLinea = Pick<
  LineaCarrito,
  "productoId" | "nombre" | "imagenUrl" | "precio" | "exclusiones"
>;

/** Tope por producto en un pedido (el backend valida lo mismo). El stock real lo controla el backend. */
export const CANTIDAD_MAXIMA = 99;

interface CartState {
  lineas: LineaCarrito[];
  agregar: (linea: NuevaLinea, cantidad: number) => void;
  cambiarCantidad: (clave: string, cantidad: number) => void;
  quitar: (clave: string) => void;
  vaciar: () => void;
  sincronizarPrecio: (clave: string, precioNuevo: number) => void;
  confirmarPrecio: (clave: string) => void;
  /** Total de unidades (lo que muestra el globito del carrito). */
  itemCount: () => number;
  total: () => number;
}

function armarClave(productoId: number, exclusiones: Exclusion[]): string {
  const ids = exclusiones
    .map((e) => e.id)
    .sort((a, b) => a - b)
    .join(",");
  return `${productoId}|${ids}`;
}

/**
 * Carrito del cliente. Se guarda en localStorage: sobrevive a recargar la
 * página y a iniciar sesión. No toca la base de datos; se convierte en
 * pedido recién en el checkout.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lineas: [],

      agregar: (linea, cantidad) =>
        set((estado) => {
          const clave = armarClave(linea.productoId, linea.exclusiones);
          const existente = estado.lineas.find((l) => l.clave === clave);
          if (existente) {
            return {
              lineas: estado.lineas.map((l) =>
                l.clave === clave
                  ? {
                      ...l,
                      cantidad: Math.min(l.cantidad + cantidad, CANTIDAD_MAXIMA),
                    }
                  : l,
              ),
            };
          }
          return {
            lineas: [
              ...estado.lineas,
              {
                ...linea,
                clave,
                precioAnterior: null,
                cantidad: Math.min(cantidad, CANTIDAD_MAXIMA),
              },
            ],
          };
        }),

      cambiarCantidad: (clave, cantidad) =>
        set((estado) => ({
          lineas:
            cantidad <= 0
              ? estado.lineas.filter((l) => l.clave !== clave)
              : estado.lineas.map((l) =>
                  l.clave === clave
                    ? { ...l, cantidad: Math.min(cantidad, CANTIDAD_MAXIMA) }
                    : l,
                ),
        })),

      quitar: (clave) =>
        set((estado) => ({
          lineas: estado.lineas.filter((l) => l.clave !== clave),
        })),

      vaciar: () => set({ lineas: [] }),

      sincronizarPrecio: (clave, precioNuevo) =>
        set((estado) => ({
          lineas: estado.lineas.map((l) =>
            l.clave === clave && l.precio !== precioNuevo
              ? { ...l, precioAnterior: l.precio, precio: precioNuevo }
              : l,
          ),
        })),

      confirmarPrecio: (clave) =>
        set((estado) => ({
          lineas: estado.lineas.map((l) =>
            l.clave === clave ? { ...l, precioAnterior: null } : l,
          ),
        })),

      itemCount: () => get().lineas.reduce((suma, l) => suma + l.cantidad, 0),
      total: () =>
        get().lineas.reduce((suma, l) => suma + l.precio * l.cantidad, 0),
    }),
    {
      name: "foodstore-carrito",
      version: 1,
      // Solo se guardan las líneas; las funciones no se serializan.
      partialize: (estado) => ({ lineas: estado.lineas }),
    },
  ),
);
