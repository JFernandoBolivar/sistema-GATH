/**
 * Identidad visual pública del sistema (login y shell). La consume el servidor
 * de Next.js; si Django no responde se usan los valores por defecto para que
 * la aplicación nunca se quede sin marca ni textos.
 */
import { cache } from "react";

import { DJANGO_API_SERVER } from "@/shared/commons/api";
import { IDENTIDAD_PUBLICA_DEFECTO, identidadDesdeApi, type IdentidadPublica } from "@/modules/configuracion/domain/identidad-publica";

export * from "@/modules/configuracion/domain/identidad-publica";

export const getIdentidadPublica = cache(async (): Promise<IdentidadPublica> => {
  try {
    const res = await fetch(`${DJANGO_API_SERVER}api/v1/configuracion/identidad-publica/`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return IDENTIDAD_PUBLICA_DEFECTO;
    const envelope = (await res.json()) as { data?: unknown };
    return identidadDesdeApi(envelope.data);
  } catch {
    return IDENTIDAD_PUBLICA_DEFECTO;
  }
});
