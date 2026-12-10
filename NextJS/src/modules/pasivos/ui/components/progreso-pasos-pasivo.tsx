"use client";

/**
 * Progreso del alta directa de pasivo: ocho pasos (pensión + los siete del
 * expediente). Da contexto de dónde está el usuario y cuánto falta sin añadir
 * otra tarjeta: una línea, la barra y el riel de pasos.
 */
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { Progress } from "@/shared/ui/components/progress";

export const PASOS_PASIVO = [
  "Pensión",
  "Datos personales",
  "Formación",
  "Cursos",
  "Antecedentes",
  "Salud",
  "Vestimenta",
  "Vivienda",
] as const;

export function ProgresoPasosPasivo({ actual }: { actual: number }) {
  const posicion = Math.min(Math.max(actual, 0), PASOS_PASIVO.length - 1);
  const porcentaje = Math.round(((posicion + 1) / PASOS_PASIVO.length) * 100);

  return (
    <section aria-label="Progreso del registro" className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-foreground">
        Paso <span className="tabular-nums">{posicion + 1}</span> de {PASOS_PASIVO.length}
        <span className="font-normal text-muted-foreground"> · {PASOS_PASIVO[posicion]}</span>
      </p>

      <Progress
        value={porcentaje}
        aria-label={`Progreso del registro: ${porcentaje}%`}
        className="h-1.5"
      />

      <ol className="mt-1 hidden grid-cols-8 gap-1 lg:grid">
        {PASOS_PASIVO.map((paso, indice) => {
          const completado = indice < posicion;
          const esActual = indice === posicion;
          return (
            <li
              key={paso}
              aria-current={esActual ? "step" : undefined}
              className="flex min-w-0 items-center gap-1.5"
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold",
                  completado && "border-primary bg-primary text-primary-foreground",
                  esActual && "border-primary text-primary ring-2 ring-primary/15",
                  !completado && !esActual && "border-border text-muted-foreground",
                )}
                aria-hidden
              >
                {completado ? <Check className="size-3.5" /> : indice + 1}
              </span>
              <span
                className={cn(
                  "truncate text-[11px]",
                  esActual ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {paso}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
