"use client";

/**
 * Resultado de la búsqueda por cédula: tarjeta de la persona seleccionada (con
 * avatar, nombre, cédula y datos extra) o alerta cuando no se encontró. Mismo
 * lenguaje visual que el bloque de búsqueda y que el pasivo seleccionado.
 */
import { AlertTriangle, ArrowLeftRight } from "lucide-react";
import { type ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";

interface EmployeeSummary {
  nombres: string;
  apellidos?: string;
  cedulaidentidad?: string;
  cedula?: string;
}

interface EmployeeInfoBannerProps {
  employee: EmployeeSummary | null;
  hasSearched: boolean;
  isLoading: boolean;
  errorMessage?: string;
  extraFields?: { label: string; value: string }[];
  /** Acción «Cambiar»: vuelve al formulario de búsqueda. */
  onCambiar?: () => void;
  /** Título de la tarjeta; por defecto «Trabajador seleccionado». */
  etiqueta?: string;
  children?: ReactNode;
}

function iniciales(nombres: string, apellidos?: string): string {
  const primera = nombres.trim().split(/\s+/)[0]?.[0] ?? "";
  const segunda = apellidos?.trim().split(/\s+/)[0]?.[0] ?? nombres.trim().split(/\s+/)[1]?.[0] ?? "";
  return `${primera}${segunda}`.toUpperCase() || "?";
}

export function EmployeeInfoBanner({
  employee,
  hasSearched,
  isLoading,
  errorMessage,
  extraFields,
  onCambiar,
  etiqueta = "Trabajador seleccionado",
  children,
}: EmployeeInfoBannerProps) {
  if (isLoading || !hasSearched) return null;

  if (!employee) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 rounded-xl border border-danger/40 bg-danger-soft p-4 text-danger"
      >
        <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">No se encontró la persona</p>
          <p className="text-sm">{errorMessage || "Verifique la cédula e intente de nuevo."}</p>
        </div>
      </div>
    );
  }

  const cedula = employee.cedulaidentidad ?? employee.cedula ?? "";

  return (
    <section aria-label={etiqueta} className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
        >
          {iniciales(employee.nombres, employee.apellidos)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{etiqueta}</p>
          <p className="break-words text-lg font-semibold leading-tight">
            {[employee.nombres, employee.apellidos].filter(Boolean).join(" ")}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {cedula ? (
              <span>
                C.I. <span className="font-medium text-foreground">{cedula}</span>
              </span>
            ) : null}
            {extraFields?.map((campo) =>
              campo.value ? (
                <span key={campo.label}>
                  {campo.label}: <span className="font-medium text-foreground">{campo.value}</span>
                </span>
              ) : null,
            )}
          </div>
          {children}
        </div>
        {onCambiar ? (
          <Button
            type="button"
            variant="outline"
            onClick={onCambiar}
            className="w-full sm:w-auto"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            Cambiar
          </Button>
        ) : null}
      </div>
    </section>
  );
}
