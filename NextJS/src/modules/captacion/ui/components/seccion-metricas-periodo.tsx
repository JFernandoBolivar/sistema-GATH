"use client";

import useSWR from "swr";
import { BarChart3, Briefcase, ClipboardList, FileCheck2, Users } from "lucide-react";

import { ResumenCifras } from "@/shared/ui/components/resumen-cifras";
import { metricasPeriodoAction } from "../../infrastructure/actions/periodos-actions";

/** Resumen del período agrupado por sentido: convocatoria, actividad y evaluación de requisitos. */
export function SeccionMetricasPeriodo({ periodoId }: { periodoId: string }) {
  const { data, error } = useSWR(["metricas-periodo", periodoId], async () => {
    const r = await metricasPeriodoAction(periodoId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  if (error) return null;
  if (!data)
    return <p className="text-sm text-muted-foreground">Calculando el resumen del período…</p>;

  return (
    <ResumenCifras
      etiqueta="Métricas del período"
      grupos={[
        {
          titulo: "Convocatoria",
          descripcion: "Cargos convocados, plazas y participación.",
          icono: Briefcase,
          cifras: [
            { etiqueta: "Cargos", valor: data.puestos, icono: Briefcase, tono: "primary" },
            { etiqueta: "Plazas", valor: data.plazas, icono: Users, tono: "info" },
            {
              etiqueta: "Expedientes",
              valor: data.expedientes,
              icono: ClipboardList,
              tono: "neutral",
            },
            {
              etiqueta: "Postulaciones",
              valor: data.postulaciones,
              icono: FileCheck2,
              tono: "success",
            },
          ],
        },
        {
          titulo: "Actividad",
          descripcion: "Distribución de las postulaciones a cargos.",
          icono: Users,
          cifras: [
            { etiqueta: "Principales", valor: data.principales, tono: "success" },
            { etiqueta: "Alternativas", valor: data.alternativas, tono: "info" },
            { etiqueta: "Reasignadas", valor: data.reasignadas, tono: "warning" },
          ],
        },
        {
          titulo: "Evaluación de requisitos",
          descripcion: "Resultado automático de las postulaciones evaluadas.",
          icono: BarChart3,
          cifras: [
            { etiqueta: "Cumple", valor: data.resultadoSugerido.CUMPLE ?? 0, tono: "success" },
            { etiqueta: "No cumple", valor: data.resultadoSugerido.NO_CUMPLE ?? 0, tono: "danger" },
            {
              etiqueta: "No evaluable",
              valor: data.resultadoSugerido.NO_EVALUABLE ?? 0,
              tono: "warning",
            },
          ],
        },
      ]}
    />
  );
}
