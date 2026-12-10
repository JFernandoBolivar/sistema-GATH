"use client";

import useSWR from "swr";
import { BarChart3 } from "lucide-react";
import { metricasPeriodoAction } from "../../infrastructure/actions/periodos-actions";

function Dato({ etiqueta, valor }: { etiqueta: string; valor: number | string }) {
  return (
    <div className="rounded-lg bg-muted/30 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{etiqueta}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{valor}</p>
    </div>
  );
}

/** Métricas del período (A8): expedientes, postulaciones y semáforo. */
export function SeccionMetricasPeriodo({ periodoId }: { periodoId: string }) {
  const { data, error } = useSWR(["metricas-periodo", periodoId], async () => {
    const r = await metricasPeriodoAction(periodoId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  if (error) return null;
  if (!data) return <p className="text-sm text-muted-foreground">Calculando métricas…</p>;

  return (
    <section className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5" aria-label="Métricas del período">
      <h2 className="flex items-center gap-2 text-base font-semibold"><BarChart3 className="size-4 text-primary" aria-hidden /> Resumen del período</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato etiqueta="Expedientes" valor={data.expedientes} />
        <Dato etiqueta="Postulaciones" valor={data.postulaciones} />
        <Dato etiqueta="Cargos" valor={data.puestos} />
        <Dato etiqueta="Plazas" valor={data.plazas} />
        <Dato etiqueta="Principales" valor={data.principales} />
        <Dato etiqueta="Alternativas" valor={data.alternativas} />
        <Dato etiqueta="Reasignadas" valor={data.reasignadas} />
        <Dato etiqueta="Cumple" valor={data.resultadoSugerido.CUMPLE ?? 0} />
        <Dato etiqueta="No cumple" valor={data.resultadoSugerido.NO_CUMPLE ?? 0} />
        <Dato etiqueta="No evaluable" valor={data.resultadoSugerido.NO_EVALUABLE ?? 0} />
      </div>
    </section>
  );
}
