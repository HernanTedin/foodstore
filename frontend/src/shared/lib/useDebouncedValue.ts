import { useEffect, useState } from "react";

/** Devuelve el valor recién después de que dejó de cambiar durante `ms` milisegundos. */
export function useDebouncedValue<T>(valor: T, ms = 400): T {
  const [retrasado, setRetrasado] = useState(valor);

  useEffect(() => {
    const id = window.setTimeout(() => setRetrasado(valor), ms);
    return () => window.clearTimeout(id);
  }, [valor, ms]);

  return retrasado;
}
