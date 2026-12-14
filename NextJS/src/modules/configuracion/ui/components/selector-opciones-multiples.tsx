"use client";

/**
 * Selector de un parámetro de lista cerrada (días de recordatorio, meses de
 * aviso, acciones sujetas a espera...). Solo permite marcar las opciones que
 * define el backend; nunca escribe valores libres.
 */
import { Check } from "lucide-react";

import { Toggle } from "@/components/ui/toggle";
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
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={ariaLabel}
        data-invalid={ariaInvalid || undefined}
        className="flex flex-wrap items-center gap-2"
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
              className="min-h-11 px-3 text-base data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {marcada ? <Check aria-hidden /> : null}
              {opcion.etiqueta}
            </Toggle>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Marque al menos una opción. Solo se admiten las opciones mostradas.
      </p>
    </div>
  );
}
