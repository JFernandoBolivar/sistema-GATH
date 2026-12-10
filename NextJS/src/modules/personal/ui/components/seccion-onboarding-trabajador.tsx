"use client";

/**
 * Ficha del trabajador: onboarding pendiente (A7/A8). Las tareas nacen en el expediente y, al contratar,
 * quedan visibles aquí por la cédula del trabajador. Solo lectura: se gestionan desde el expediente.
 */
import useSWR from "swr";
import { ListChecks, Loader2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { ESTADO_TAREA, type TareaIncorporacionDTO } from "@/modules/captacion/domain/periodo";
import { tareaIncorporacionDesdeApi } from "@/modules/captacion/infrastructure/mappers/mapper-periodo";

async function cargar(cedula: string): Promise<TareaIncorporacionDTO[]> {
  const respuesta = await fetch(`/api/v1/postulacion/onboarding-empleado/${encodeURIComponent(cedula)}/`, {
    credentials: "include", headers: { Accept: "application/json" },
  });
  if (!respuesta.ok) throw new Error("No fue posible cargar el onboarding del trabajador.");
  const cuerpo = await respuesta.json() as { data?: unknown[] };
  return (cuerpo.data ?? []).map(tareaIncorporacionDesdeApi);
}

export function SeccionOnboardingTrabajador({ cedula }: { cedula: string }) {
  const { data, error, isLoading } = useSWR(["onboarding-trabajador", cedula], () => cargar(cedula));
  const tareas = data ?? [];
  const pendientes = tareas.filter((t) => t.estado !== "COMPLETADA");

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden />
        </CardContent>
      </Card>
    );
  }
  if (error) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground">
          No se pudo cargar el onboarding del trabajador.
        </CardContent>
      </Card>
    );
  }
  if (tareas.length === 0) return null;

  return (
    <Card data-testid="seccion-onboarding-trabajador">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Onboarding del trabajador <ListChecks className="size-5" aria-hidden />
          {pendientes.length > 0 ? (
            <span className="text-sm font-normal text-muted-foreground">({pendientes.length} pendiente(s))</span>
          ) : null}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {tareas.map((t) => (
            <li key={t.id} className="flex flex-col gap-1 rounded-lg border border-border/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{t.titulo}</span>
                <StatusBadge texto={ESTADO_TAREA[t.estado].texto} tono={ESTADO_TAREA[t.estado].tono} />
              </div>
              {t.descripcion ? <p className="text-sm text-muted-foreground">{t.descripcion}</p> : null}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {t.responsable ? <span>Responsable: {t.responsable}</span> : null}
                {t.fechaLimite ? <span>Límite: {t.fechaLimite}</span> : null}
                {t.evidencia ? <span>Evidencia: {t.evidencia}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
