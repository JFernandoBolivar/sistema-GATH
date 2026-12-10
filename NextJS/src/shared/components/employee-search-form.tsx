"use client";

/**
 * Búsqueda de una persona por cédula.
 *
 * Mismo bloque aprobado en «Egreso de pasivo»: icono, título, ayuda, campo con
 * lupa y botón con texto. Solo admite dígitos, avisa del estado de búsqueda y
 * deja el error junto al campo. En modo `compacto` se quita la tarjeta
 * contenedora para usarlo dentro de un formulario largo.
 */
import { useId, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Search, UserSearch, type LucideIcon } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { cn } from "@/lib/utils";

const MAX_CEDULA = 10;

export interface EmployeeSearchFormProps {
  onSearch: (cedula: string) => void;
  /** Título del bloque (alias histórico `label`). */
  titulo?: string;
  /** @deprecated use `titulo`. */
  label?: string;
  ayuda?: string;
  placeholder?: string;
  textoBoton?: string;
  icono?: LucideIcon;
  cargando?: boolean;
  error?: string | null;
  disabled?: boolean;
  valorInicial?: string;
  autoFocus?: boolean;
  /** Sin tarjeta contenedora, para pasos de wizard. */
  compacto?: boolean;
  className?: string;
}

export function EmployeeSearchForm({
  onSearch,
  titulo,
  label,
  ayuda = "Escriba la cédula para cargar los datos de la persona.",
  placeholder = "Cédula, p. ej. 12345678",
  textoBoton = "Buscar",
  icono: Icono = UserSearch,
  cargando = false,
  error = null,
  disabled = false,
  valorInicial = "",
  autoFocus = false,
  compacto = false,
  className,
}: EmployeeSearchFormProps) {
  const [texto, setTexto] = useState(valorInicial);
  const inputId = useId();
  const ayudaId = `${inputId}-ayuda`;
  const errorId = `${inputId}-error`;
  const tituloVisible = titulo ?? label ?? "Buscar trabajador";
  const ocupado = cargando || disabled;

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const cedula = texto.trim();
    if (!cedula || ocupado) return;
    onSearch(cedula);
  };

  const contenido = (
    <>
      <div className="mb-4 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Icono className="size-5" />
        </span>
        <div className="min-w-0">
          <Label htmlFor={inputId} className="text-base font-semibold">
            {tituloVisible}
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
            autoFocus={autoFocus}
            placeholder={placeholder}
            value={texto}
            onChange={(evento) => setTexto(evento.target.value.replace(/\D/g, "").slice(0, MAX_CEDULA))}
            disabled={ocupado}
            maxLength={MAX_CEDULA}
            aria-describedby={error ? `${ayudaId} ${errorId}` : ayudaId}
            aria-invalid={error ? true : undefined}
            className="h-11 bg-background pl-9"
          />
        </div>
        <Button type="submit" disabled={ocupado || !texto.trim()} className="h-11 sm:min-w-32">
          {cargando ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="size-4" aria-hidden="true" />
          )}
          {cargando ? "Buscando…" : textoBoton}
        </Button>
      </form>

      <div aria-live="polite" className="min-h-5">
        {error ? (
          <p id={errorId} role="alert" className="mt-3 flex items-start gap-2 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}
      </div>
    </>
  );

  if (compacto) {
    return <div className={cn("flex flex-col", className)}>{contenido}</div>;
  }

  return (
    <section
      aria-label="Buscar persona por cédula"
      className={cn("rounded-xl border bg-muted/30 p-4 sm:p-6", className)}
    >
      {contenido}
    </section>
  );
}

export default EmployeeSearchForm;
