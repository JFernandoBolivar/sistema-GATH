"use client";

import { useEffect, useState } from "react";

/** Devuelve `valor` solo después de que el usuario deja de escribir durante `espera` ms. */
export function useDebouncedValor<T>(valor: T, espera = 350): T {
  const [debounced, setDebounced] = useState(valor);

  useEffect(() => {
    const temporizador = setTimeout(() => setDebounced(valor), espera);
    return () => clearTimeout(temporizador);
  }, [valor, espera]);

  return debounced;
}
