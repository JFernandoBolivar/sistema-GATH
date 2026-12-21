"use client";

/**
 * Buscador único de una persona por cédula con el diseño aprobado en
 * «Egreso de pasivo»: mientras no hay selección muestra el bloque de búsqueda
 * (ícono, título, ayuda, campo con lupa, botón y error inline); al encontrar a
 * la persona el buscador se reemplaza por la tarjeta de la persona elegida con
 * avatar, nombre, cédula, badge/datos extra y acción «Cambiar».
 */
import { useId, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  Loader2,
  Search,
  UserSearch,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";

const MAX_CEDULA_DEFECTO = 10;

export interface DatoExtraPersona {
  label: string;
  value: string;
}

export interface PersonaCedulaResumen {
  nombreCompleto: string;
  cedula: string;
  /** Badge opcional (p. ej. PASIVO, ACTIVO). */
  tipo?: string | null;
  /** Datos adicionales junto a la cédula (p. ej. estado civil). */
  extraFields?: DatoExtraPersona[];
}

export interface SelectorPersonaCedulaProps {
  persona: PersonaCedulaResumen | null;
  buscando: boolean;
  error: string | null;
  onBuscar: (cedula: string) => void;
  onCambiar: () => void;
  /** Notifica cada cambio de la cédula saneada (para búsquedas en vivo). */
  onCambiarTexto?: (texto: string) => void;
  /** Permite seguir escribiendo mientras hay una consulta en curso (búsqueda en vivo). */
  permitirEscribirMientrasBusca?: boolean;
  titulo: string;
  ayuda: string;
  etiquetaSeleccionado?: string;
  placeholder?: string;
  textoBoton?: string;
  ariaLabelBuscar?: string;
  ariaLabelSeleccionado?: string;
  icono?: LucideIcon;
  maxCedula?: number;
  disabled?: boolean;
  className?: string;
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

function FormularioBusquedaPersona({
  buscando,
  error,
  onBuscar,
  onCambiarTexto,
  permitirEscribirMientrasBusca = false,
  titulo,
  ayuda,
  placeholder = "Cédula, p. ej. 12345678",
  textoBoton = "Buscar",
  ariaLabelBuscar,
  icono: Icono = UserSearch,
  maxCedula = MAX_CEDULA_DEFECTO,
  disabled,
  className,
}: Omit<
  SelectorPersonaCedulaProps,
  "persona" | "onCambiar" | "etiquetaSeleccionado" | "ariaLabelSeleccionado"
>) {
  const [texto, setTexto] = useState("");
  const inputId = useId();
  const ayudaId = `${inputId}-ayuda`;
  const errorId = `${inputId}-error`;
  const ocupado = buscando || disabled;

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const cedula = texto.trim();
    if (cedula && !ocupado) onBuscar(cedula);
  };

  return (
    <section
      aria-label={ariaLabelBuscar ?? "Buscar persona por cédula"}
      className={cn("rounded-xl border bg-muted/30 p-4 sm:p-6", className)}
    >
      <div className="mb-4 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Icono className="size-5" />
        </span>
        <div className="min-w-0">
          <Label htmlFor={inputId} className="text-base font-semibold">
            {titulo}
          </Label>
          <p id={ayudaId} className="text-sm text-muted-foreground">
            {ayuda}
          </p>
        </div>
      </div>

      <form onSubmit={enviar} className="flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={placeholder}
            value={texto}
            onChange={(evento) => {
              const limpio = evento.target.value.replace(/\D/g, "").slice(0, maxCedula);
              setTexto(limpio);
              onCambiarTexto?.(limpio);
            }}
            disabled={disabled || (buscando && !permitirEscribirMientrasBusca)}
            maxLength={maxCedula}
            aria-describedby={error ? `${ayudaId} ${errorId}` : ayudaId}
            aria-invalid={error ? true : undefined}
            className="h-11 bg-background pl-9"
          />
        </div>
        <Button type="submit" disabled={ocupado || !texto.trim()} className="h-11 sm:min-w-32">
          {" "}
          {buscando ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="size-4" aria-hidden="true" />
          )}
          {buscando ? "Buscando…" : textoBoton}
        </Button>
      </form>

      <div aria-live="polite" className="min-h-5">
        {error ? (
          <p
            id={errorId}
            role="alert"
            className="mt-3 flex items-start gap-2 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function SelectorPersonaCedula({
  persona,
  etiquetaSeleccionado = "Persona seleccionada",
  onCambiar,
  ariaLabelSeleccionado,
  buscando,
  disabled,
  className,
  icono: Icono = UserSearch,
  maxCedula = MAX_CEDULA_DEFECTO,
  ...propsBusqueda
}: SelectorPersonaCedulaProps) {
  if (persona) {
    return (
      <section
        aria-label={ariaLabelSeleccionado ?? etiquetaSeleccionado}
        className="rounded-xl border bg-muted/30 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
          >
            {iniciales(persona.nombreCompleto)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {etiquetaSeleccionado}
            </p>
            <p className="break-words text-lg font-semibold leading-tight">
              {persona.nombreCompleto}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>
                C.I. <span className="font-medium text-foreground">{persona.cedula}</span>
              </span>
              {persona.tipo ? <Badge variant="secondary">{persona.tipo}</Badge> : null}
              {persona.extraFields?.map((campo) =>
                campo.value ? (
                  <span key={campo.label}>
                    {campo.label}:{" "}
                    <span className="font-medium text-foreground">{campo.value}</span>
                  </span>
                ) : null,
              )}
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={disabled || buscando}
            onClick={onCambiar}
            className="w-full sm:w-auto"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            Cambiar
          </Button>
        </div>
      </section>
    );
  }

  return (
    <FormularioBusquedaPersona
      {...propsBusqueda}
      buscando={buscando}
      disabled={disabled}
      maxCedula={maxCedula}
      icono={Icono}
      className={className}
    />
  );
}

export default SelectorPersonaCedula;
