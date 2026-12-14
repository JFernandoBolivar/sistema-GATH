"use client";

/**
 * Selector de un parámetro de lista cerrada (días de recordatorio, meses de
 * aviso, acciones sujetas a espera...). Solo permite marcar las opciones que
 * define el backend; nunca escribe valores libres.
 */
import { Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import type { OpcionParametroDTO } from "../../application/dtos/parametro-dto";

function separar(valor: string): string[] {
  return valor
    .replaceAll(";", ",")
    .split(",")
    .map((parte) => parte.trim())
    .filter(Boolean);
}

export function SelectorOpcionesMultiples({
  opciones,
  valor,
  onChange,
  disabled = false,
  ariaInvalid = false,
  ariaLabel,
}: {
  opciones: OpcionParametroDTO[];
  valor: string;
  onChange: (valor: string) => void;
  disabled?: boolean;
  ariaInvalid?: boolean;
  ariaLabel?: string;
}) {
  const seleccionadas = new Set(separar(valor));

  function alternar(opcion: string, marcada: boolean) {
    const siguiente = new Set(seleccionadas);
    if (marcada) siguiente.add(opcion);
    else siguiente.delete(opcion);
    onChange(
      opciones
        .map((o) => o.valor)
        .filter((o) => siguiente.has(o))
        .join(","),
    );
  }

  return (
    <div
      className={cn(
        "w-full rounded-lg border border-border/70 bg-muted/15 p-3",
        ariaInvalid && "border-destructive/60 bg-destructive/5",
      )}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Opciones disponibles
        </span>
        <Badge variant="secondary" className="text-[11px] font-normal">
          {seleccionadas.size} de {opciones.length} seleccionadas
        </Badge>
      </div>

      <div
        role="group"
        aria-label={ariaLabel}
        data-invalid={ariaInvalid || undefined}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4"
      >
        {opciones.map((opcion) => {
          const marcada = seleccionadas.has(opcion.valor);
          return (
            <Toggle
              key={opcion.valor}
              type="button"
              variant="outline"
              pressed={marcada}
              disabled={disabled}
              onPressedChange={(presionado) => alternar(opcion.valor, presionado)}
              className={cn(
                "h-10 w-full justify-start gap-2 rounded-md border-border/80 bg-background px-2.5 text-sm font-normal shadow-none",
                "hover:border-primary/40 hover:bg-primary/5",
                "data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary",
              )}
            >
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                  marcada
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted-foreground/40 bg-background",
                )}
                aria-hidden="true"
              >
                {marcada ? <Check className="size-3" strokeWidth={3} /> : null}
              </span>
              <span className="truncate">{opcion.etiqueta}</span>
            </Toggle>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        Marque al menos una opción. Solo se admiten las opciones mostradas.
      </p>
    </div>
  );
}
