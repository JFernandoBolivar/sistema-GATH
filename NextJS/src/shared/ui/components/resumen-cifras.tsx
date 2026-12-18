import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface CifraResumen {
  etiqueta: string;
  valor: number | string;
  /** Ayuda corta bajo la cifra. */
  detalle?: string;
  icono?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Color semántico del icono. */
  tono?: "primary" | "success" | "warning" | "danger" | "info" | "neutral";
}

export interface GrupoCifras {
  titulo?: string;
  descripcion?: string;
  icono?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  cifras: CifraResumen[];
}

const TONO_ICONO: Record<NonNullable<CifraResumen["tono"]>, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-muted text-muted-foreground",
};

/** Tira de cifras agrupadas por sentido (evita decenas de tarjetas iguales). */
export function ResumenCifras({
  grupos,
  className,
  acciones,
  etiqueta = "Resumen de cifras",
}: {
  grupos: readonly GrupoCifras[];
  className?: string;
  acciones?: ReactNode;
  etiqueta?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-3", className)} aria-label={etiqueta}>
      {grupos.map((grupo, gi) => {
        const IconoGrupo = grupo.icono;
        return (
          <div
            key={grupo.titulo ?? gi}
            className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
          >
            {grupo.titulo ? (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  {IconoGrupo ? (
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <IconoGrupo className="size-4" aria-hidden />
                    </span>
                  ) : null}
                  <div>
                    <h2 className="text-sm font-semibold">{grupo.titulo}</h2>
                    {grupo.descripcion ? (
                      <p className="text-xs text-muted-foreground">{grupo.descripcion}</p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}
            <dl
              className={cn(
                "grid gap-3",
                grupo.titulo && "mt-4",
                grupo.cifras.length <= 3
                  ? "sm:grid-cols-3"
                  : grupo.cifras.length === 4
                    ? "sm:grid-cols-2 lg:grid-cols-4"
                    : "sm:grid-cols-2 lg:grid-cols-5",
              )}
            >
              {grupo.cifras.map((c) => {
                const Icono = c.icono;
                return (
                  <div
                    key={c.etiqueta}
                    className="flex min-w-0 items-start gap-3 rounded-lg bg-muted/30 p-3"
                  >
                    {Icono ? (
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg",
                          TONO_ICONO[c.tono ?? "neutral"],
                        )}
                      >
                        <Icono className="size-4" aria-hidden />
                      </span>
                    ) : null}
                    <div className="min-w-0">
                      <dt className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {c.etiqueta}
                      </dt>
                      <dd className="text-2xl font-bold tabular-nums leading-tight">{c.valor}</dd>
                      {c.detalle ? (
                        <p className="text-xs text-muted-foreground">{c.detalle}</p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </dl>
          </div>
        );
      })}
      {acciones}
    </section>
  );
}
