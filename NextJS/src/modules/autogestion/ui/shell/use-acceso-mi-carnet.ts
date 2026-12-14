"use client";

import useSWR from "swr";

import { getMiCarnetAccesoAction } from "../../infrastructure/actions/autogestion-actions";

/**
 * Acceso a Mi Carnet según el backend (alcance configurable y usuarios
 * específicos). Mientras no se conoce la respuesta se oculta el ítem: no se
 * duplica la regla en el frontend ni se muestra un acceso que luego falla.
 */
export function useAccesoMiCarnet(): { puedeVerCarnet: boolean; cargando: boolean } {
  const { data, isLoading } = useSWR("mi-carnet-acceso", () => getMiCarnetAccesoAction(), {
    // El alcance se cambia en Configuración; al volver a Autogestión debe
    // consultarse de nuevo, sin reutilizar una respuesta vieja en caché.
    revalidateOnMount: true,
    revalidateOnFocus: true,
    dedupingInterval: 0,
    shouldRetryOnError: true,
    errorRetryCount: 1,
  });
  return { puedeVerCarnet: data === true, cargando: isLoading };
}
