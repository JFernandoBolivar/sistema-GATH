"use client";

/**
 * Select con buscador (Popover + Command), portado tal cual del legado
 * (`components/ui/combobox.tsx`) para los catálogos largos del wizard de
 * registro de personal.
 *
 * Regla UX: toda lista de opciones que pueda superar ~15 elementos debe usar
 * este Combobox con búsqueda (permisos, catálogos, trabajadores). Un Select
 * plano solo para listas cortas y estables.
 */

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface ComboboxOption {
  value: string;
  label: string;
}

export interface ComboboxGrupo {
  etiqueta: string;
  opciones: ComboboxOption[];
}

interface ComboboxProps {
  options: ComboboxOption[];
  /** Opciones agrupadas (se muestran después de `options`). */
  grupos?: ComboboxGrupo[];
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  /** Para asociar la etiqueta (<label htmlFor>) y los mensajes de error. */
  id?: string;
  invalido?: boolean;
  describedBy?: string;
  /** Etiqueta accesible cuando no hay un <label htmlFor> visible. */
  ariaLabel?: string;
}

export function Combobox({
  options,
  grupos,
  value,
  onChange,
  placeholder = "Seleccione una opción",
  searchPlaceholder = "Buscar...",
  emptyText = "Sin resultados.",
  disabled,
  className,
  id,
  invalido,
  describedBy,
  ariaLabel,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const todas = React.useMemo(
    () => [...options, ...(grupos?.flatMap((grupo) => grupo.opciones) ?? [])],
    [options, grupos],
  );
  const selected = todas.find((o) => o.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          id={id}
          aria-label={ariaLabel}
          aria-invalid={invalido || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          className={cn(
            "w-full min-w-0 justify-between font-normal",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          <span className="min-w-0 flex-1 truncate text-left" title={selected?.label}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(28rem,calc(100vw-2rem))] min-w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            {options.length > 0 ? (
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    onSelect={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 size-4",
                        option.value === value ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="whitespace-normal break-words text-left leading-snug">{option.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {grupos?.map((grupo) => (
              <CommandGroup key={grupo.etiqueta} heading={grupo.etiqueta}>
                {grupo.opciones.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    onSelect={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 size-4",
                        option.value === value ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="whitespace-normal break-words text-left leading-snug">{option.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
