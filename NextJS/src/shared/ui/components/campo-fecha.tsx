"use client";

import { useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarDays, X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { cn } from "@/lib/utils";

function parsear(valor: string): Date | undefined {
  if (!valor) return undefined;
  const [anio, mes, dia] = valor.split("-").map(Number);
  if (!anio || !mes || !dia) return undefined;
  const fecha = new Date(anio, mes - 1, dia);
  return Number.isNaN(fecha.getTime()) ? undefined : fecha;
}

function aIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

/** Fecha (sin hora) con calendario shadcn. Valor `AAAA-MM-DD`. */
export function CampoFecha({
  id,
  valor,
  onCambiar,
  min,
  max,
  placeholder = "Seleccione una fecha",
  disabled,
  invalido,
  describedBy,
}: {
  id?: string;
  valor: string;
  onCambiar: (valor: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  invalido?: boolean;
  describedBy?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const fecha = parsear(valor);
  const minimo = parsear(min ?? "");
  const maximo = parsear(max ?? "");

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          id={id}
          disabled={disabled}
          aria-invalid={invalido || undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-11 w-full justify-start gap-2 text-left text-sm font-normal",
            !fecha && "text-muted-foreground",
          )}
        >
          <CalendarDays aria-hidden className="size-4 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1 truncate">
            {fecha ? format(fecha, "dd/MM/yyyy", { locale: es }) : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={es}
          selected={fecha}
          onSelect={(dia) => {
            if (!dia) return;
            onCambiar(aIso(dia));
            setAbierto(false);
          }}
          disabled={[
            ...(minimo ? [{ before: minimo }] : []),
            ...(maximo ? [{ after: maximo }] : []),
          ]}
        />
        <div className="flex justify-end border-t p-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onCambiar("");
              setAbierto(false);
            }}
          >
            <X aria-hidden /> Borrar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
