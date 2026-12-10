"use client";

import { useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarDays, X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { cn } from "@/lib/utils";

const HORAS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTOS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

function parsear(valor: string): Date | undefined {
  if (!valor) return undefined;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? undefined : fecha;
}

function aInputLocal(fecha: Date): string {
  const desplazamiento = fecha.getTimezoneOffset() * 60_000;
  return new Date(fecha.getTime() - desplazamiento).toISOString().slice(0, 16);
}

/**
 * Fecha y hora con calendario y selectores shadcn. El valor usa el mismo formato de
 * `<input type="datetime-local">` (`AAAA-MM-DDTHH:mm`) para no cambiar los formularios.
 */
export function CampoFechaHora({
  id,
  valor,
  onCambiar,
  min,
  placeholder = "Seleccione fecha y hora",
  disabled,
  invalido,
  describedBy,
}: {
  id?: string;
  valor: string;
  onCambiar: (valor: string) => void;
  min?: string;
  placeholder?: string;
  disabled?: boolean;
  invalido?: boolean;
  describedBy?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const fecha = parsear(valor);
  const minimo = parsear(min ?? "");
  const hora = fecha ? String(fecha.getHours()).padStart(2, "0") : "08";
  const minuto = fecha ? String(fecha.getMinutes()).padStart(2, "0") : "00";
  const minutos = MINUTOS.includes(minuto) ? MINUTOS : [...MINUTOS, minuto].sort();

  function cambiarDia(dia: Date | undefined) {
    if (!dia) return;
    const siguiente = new Date(dia);
    siguiente.setHours(Number(hora), Number(minuto), 0, 0);
    onCambiar(aInputLocal(siguiente));
  }

  function cambiarHora(nuevaHora: string) {
    const base = fecha ? new Date(fecha) : new Date();
    base.setHours(Number(nuevaHora), Number(minuto), 0, 0);
    onCambiar(aInputLocal(base));
  }

  function cambiarMinuto(nuevoMinuto: string) {
    const base = fecha ? new Date(fecha) : new Date();
    base.setHours(Number(hora), Number(nuevoMinuto), 0, 0);
    onCambiar(aInputLocal(base));
  }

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
            "h-11 w-full justify-start gap-2 text-left font-normal",
            !fecha && "text-muted-foreground",
          )}
        >
          <CalendarDays aria-hidden className="size-4 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1 truncate">
            {fecha ? format(fecha, "dd/MM/yyyy HH:mm", { locale: es }) : placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={es}
          selected={fecha}
          onSelect={cambiarDia}
          disabled={minimo ? { before: minimo } : undefined}
          autoFocus
        />
        <div className="flex items-end gap-2 border-t p-3">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Hora</span>
            <Select value={hora} onValueChange={cambiarHora}>
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {HORAS.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <span className="pb-1.5 text-muted-foreground">:</span>
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Minutos</span>
            <Select value={minuto} onValueChange={cambiarMinuto}>
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {minutos.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 shrink-0"
            aria-label="Borrar fecha y hora"
            onClick={() => {
              onCambiar("");
              setAbierto(false);
            }}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
