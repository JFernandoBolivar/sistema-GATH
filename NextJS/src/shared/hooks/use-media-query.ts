"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Media query reactiva sin duplicar el árbol en el DOM (evita ids repetidos). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (alCambiar: () => void) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => undefined;
      }
      const mql = window.matchMedia(query);
      mql.addEventListener("change", alCambiar);
      return () => mql.removeEventListener("change", alCambiar);
    },
    [query],
  );
  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia(query).matches;
  }, [query]);
  const getServerSnapshot = useCallback(() => false, []);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
