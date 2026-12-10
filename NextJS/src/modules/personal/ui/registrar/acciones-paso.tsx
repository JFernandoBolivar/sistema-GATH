import { ArrowLeft, ArrowRight, Check, Save, X } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/lib/utils";

export interface AccionesBorradorPaso {
  onAtras?: (valores: object) => void;
  onGuardar?: (valores: object) => void;
  onCambio?: (valores: object) => void;
  onCancelar?: (valores: object) => void;
  guardando?: boolean;
  guardadoEn?: Date | null;
  errorGuardado?: string | null;
  hayCambios?: boolean;
  esUltimo?: boolean;
}

/** Barra inferior de cada paso: retroceso, borrador y avance. */
export function AccionesPaso({
  onAtras,
  onGuardar,
  onCancelar,
  onSiguiente,
  esUltimo = false,
  etiquetaSiguiente,
  deshabilitado = false,
  guardando = false,
  guardadoEn,
  errorGuardado,
  puedeGuardar = true,
  tipoSiguiente = "submit",
  className,
}: {
  onAtras?: () => void;
  onGuardar?: () => void;
  onCancelar?: () => void;
  onSiguiente?: () => void;
  esUltimo?: boolean;
  etiquetaSiguiente?: string;
  deshabilitado?: boolean;
  guardando?: boolean;
  guardadoEn?: Date | null;
  errorGuardado?: string | null;
  puedeGuardar?: boolean;
  tipoSiguiente?: "submit" | "button";
  className?: string;
}) {
  const textoEstado = guardando
    ? "Guardando…"
    : errorGuardado
      ? errorGuardado
      : guardadoEn
        ? `Guardado a las ${guardadoEn.toLocaleTimeString("es-VE", {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        : puedeGuardar
          ? "Aún no se ha guardado un borrador"
          : "Sin cambios por guardar";

  return (
    <div
      className={cn(
        "rounded-xl border border-primary/15 bg-primary/[0.04] p-3 shadow-sm",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex flex-wrap gap-2">
            {onCancelar ? (
              <Button
                type="button"
                variant="ghost"
                size="lg"
                className="min-h-11 flex-1 text-muted-foreground hover:text-foreground sm:flex-none"
                onClick={onCancelar}
              >
                <X aria-hidden /> Cancelar
              </Button>
            ) : onAtras ? (
              <Button
                type="button"
                variant="ghost"
                size="lg"
                className="min-h-11 flex-1 text-muted-foreground hover:text-foreground sm:flex-none"
                onClick={onAtras}
              >
                <ArrowLeft aria-hidden /> Atrás
              </Button>
            ) : null}
            {onGuardar ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="min-h-11 flex-1 border-primary/30 bg-background text-primary hover:bg-primary/10 hover:text-primary sm:flex-none"
                onClick={onGuardar}
                disabled={!puedeGuardar || guardando}
                title={puedeGuardar ? undefined : "No hay cambios por guardar"}
              >
                <Save aria-hidden /> Guardar borrador
              </Button>
            ) : null}
          </div>
          <p
            role="status"
            aria-live="polite"
            className={cn(
              "text-xs",
              errorGuardado ? "font-medium text-danger" : "text-muted-foreground",
            )}
          >
            {textoEstado}
          </p>
        </div>
        <Button
          type={tipoSiguiente}
          size="lg"
          className="min-h-12 w-full font-semibold shadow-sm sm:w-auto sm:min-w-40"
          disabled={deshabilitado || guardando}
          onClick={tipoSiguiente === "button" ? onSiguiente : undefined}
        >
          {etiquetaSiguiente ?? (esUltimo ? "Finalizar registro" : "Siguiente")}
          {esUltimo ? <Check aria-hidden /> : <ArrowRight aria-hidden />}
        </Button>
      </div>
    </div>
  );
}
