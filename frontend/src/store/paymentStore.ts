import { create } from "zustand";

export type ModoEntrega = "RETIRO" | "ENVIO";

/**
 * Estado del checkout: cómo recibe el pedido, a dónde y cómo paga.
 * No se guarda en el navegador: si se recarga, se vuelve a elegir.
 */
interface PaymentState {
  modo: ModoEntrega;
  direccionId: number | null;
  formaPago: string | null;
  notas: string;
  /** Clave de idempotencia del intento de confirmación en curso. */
  clave: string | null;
  /** Huella del pedido al que pertenece la clave (ítems, entrega, pago y notas). */
  firma: string | null;
  setModo: (modo: ModoEntrega) => void;
  setDireccion: (id: number | null) => void;
  setFormaPago: (codigo: string) => void;
  setNotas: (notas: string) => void;
  /**
   * Devuelve la clave para este pedido. Si es el mismo pedido que el último intento
   * (misma firma), reusa la clave: así un reintento después de un error de red no
   * crea un pedido duplicado. Si el pedido cambió, crea una clave nueva.
   */
  obtenerClave: (firma: string) => string;
  reiniciar: () => void;
}

const INICIAL = {
  modo: "RETIRO" as ModoEntrega,
  direccionId: null,
  formaPago: null,
  notas: "",
  clave: null,
  firma: null,
};

export const usePaymentStore = create<PaymentState>()((set, get) => ({
  ...INICIAL,
  setModo: (modo) => set({ modo }),
  setDireccion: (direccionId) => set({ direccionId }),
  setFormaPago: (formaPago) => set({ formaPago }),
  setNotas: (notas) => set({ notas }),
  obtenerClave: (firma) => {
    const { clave, firma: anterior } = get();
    if (clave && anterior === firma) return clave;
    const nueva = crypto.randomUUID();
    set({ clave: nueva, firma });
    return nueva;
  },
  reiniciar: () => set({ ...INICIAL }),
}));
