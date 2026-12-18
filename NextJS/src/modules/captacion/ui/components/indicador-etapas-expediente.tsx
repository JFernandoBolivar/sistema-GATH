"use client";

import { Check, Circle, CircleDashed, Lock } from "lucide-react";

import { cn } from "@/lib/utils";
import type { DetalleExpediente } from "../../domain/expediente";
import { etapasExpediente, type EstadoEtapa } from "../../domain/etapas-expediente";
import { sinJerga } from "../../domain/jerga";

const TEXTO_ESTADO: Record<EstadoEtapa, string> = {
  hecho: "Hecho",
  actual: "En curso",
  pendiente: "Pendiente",
  bloqueado: "En espera",
  fuera_sistema: "Fuera del sistema",
};

const CLASE_CIRCULO: Record<EstadoEtapa, string> = {
  hecho: "border-success/40 bg-success-soft text-success",
  actual: "border-primary bg-primary text-primary-foreground shadow-sm ring-4 ring-primary/15",
  pendiente: "border-border bg-card text-muted-foreground",
  bloqueado: "border-border bg-muted text-muted-foreground",
  fuera_sistema: "border-dashed border-border bg-muted/40 text-muted-foreground",
};

/**
 * Recorrido compacto del expediente en siete etapas. Usa una cuadrícula responsive (sin scroll horizontal)
 * con la etapa actual destacada; las etapas desactivadas en el flujo se muestran como «Fuera del sistema».
 */
export function IndicadorEtapasExpediente({ detalle }: { detalle: DetalleExpediente }) {
  const etapas = etapasExpediente({
    estado: detalle.expediente.estado,
    flujo: detalle.flujo,
    historial: detalle.historial,
    ventana: detalle.expediente.ventana,
  });
  const actual = etapas.find((e) => e.estado === "actual");

  return (
    <section
      aria-label="Etapas del expediente"
      data-testid="etapas-expediente"
      className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
    >
      <div>
        <h3 className="text-base font-semibold">Etapas del expediente</h3>
        <p className="text-sm text-muted-foreground">
          {actual
            ? sinJerga(actual.descripcion)
            : "Recorrido del ingreso y punto en el que se encuentra."}
        </p>
      </div>
      <ol
        aria-label="Etapas del expediente"
        className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 lg:grid-cols-7"
      >
        {etapas.map((etapa, i) => (
          <li
            key={etapa.id}
            data-testid={`paso-${etapa.id}`}
            data-estado={etapa.estado}
            aria-current={etapa.estado === "actual" ? "step" : undefined}
            className={cn(
              "flex min-w-0 flex-col gap-1.5 rounded-lg p-2",
              etapa.estado === "actual" && "bg-primary/5 ring-1 ring-primary/20",
              etapa.estado === "fuera_sistema" && "opacity-70",
            )}
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                  CLASE_CIRCULO[etapa.estado],
                )}
              >
                {etapa.estado === "hecho" ? (
                  <Check className="size-4" />
                ) : etapa.estado === "bloqueado" ? (
                  <Lock className="size-3.5" />
                ) : etapa.estado === "pendiente" || etapa.estado === "fuera_sistema" ? (
                  <CircleDashed className="size-3.5" />
                ) : (
                  <Circle className="size-3.5" />
                )}
              </span>
              <span className="text-sm font-semibold leading-tight">
                {i + 1}. {etapa.titulo}
              </span>
            </span>
            <span
              className={cn(
                "text-xs font-semibold uppercase tracking-wide",
                etapa.estado === "actual" ? "text-primary" : "text-muted-foreground",
              )}
            >
              {TEXTO_ESTADO[etapa.estado]}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
