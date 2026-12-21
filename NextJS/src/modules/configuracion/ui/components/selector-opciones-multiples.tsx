"use client";

/**
 * Selector de un parámetro de lista cerrada (días de recordatorio, meses de
 * aviso, acciones sujetas a espera...). Solo permite marcar las opciones que
 * define el backend; nunca escribe valores libres.
 *
 * En la página se resume en una tarjeta compacta y las opciones se eligen en
 * un diálogo, para no llenar de botones cada fila de parámetros.
 */
import { useState } from "react";
import { Check, ChevronRight, ListChecks } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

function BotonOpcion({
  etiqueta,
  marcada,
  disabled,
  onPressedChange,
}: {
  etiqueta: string;
  marcada: boolean;
  disabled: boolean;
  onPressedChange: (presionado: boolean) => void;
}) {
  return (
    <Toggle
      type="button"
      variant="outline"
      pressed={marcada}
      disabled={disabled}
      onPressedChange={onPressedChange}
      className={cn(
        "h-auto min-h-11 w-full justify-start gap-2 whitespace-normal rounded-md border-border/80 bg-background px-3 py-2 text-left text-sm font-normal shadow-none",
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
      <span className="min-w-0 flex-1 leading-snug">{etiqueta}</span>
    </Toggle>
  );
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
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState<Set<string>>(() => new Set());
  const seleccionadas = new Set(separar(valor));
  const etiquetasSeleccionadas = opciones
    .filter((opcion) => seleccionadas.has(opcion.valor))
    .map((opcion) => opcion.etiqueta);
  const resumenSeleccion =
    etiquetasSeleccionadas.length > 0
      ? etiquetasSeleccionadas.join(", ")
      : "Ninguna opción seleccionada";

  function abrirModal() {
    if (disabled) return;
    setBorrador(new Set(seleccionadas));
    setAbierto(true);
  }

  function alternarEnBorrador(opcion: string, marcada: boolean) {
    setBorrador((previo) => {
      const siguiente = new Set(previo);
      if (marcada) siguiente.add(opcion);
      else siguiente.delete(opcion);
      return siguiente;
    });
  }

  function aplicarSeleccion() {
    if (borrador.size === 0) return;
    onChange(
      opciones
        .map((opcion) => opcion.valor)
        .filter((opcion) => borrador.has(opcion))
        .join(","),
    );
    setAbierto(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-invalid={ariaInvalid || undefined}
        onClick={abrirModal}
        className={cn(
          "h-auto min-h-12 w-full justify-between gap-3 whitespace-normal rounded-lg border-border/80 bg-background px-3 py-2 text-left font-normal shadow-xs hover:border-primary/40 hover:bg-primary/5",
          ariaInvalid && "border-destructive/60 bg-destructive/5",
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-md border border-primary/15 bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <ListChecks className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">
              {seleccionadas.size} de {opciones.length} seleccionadas
            </span>
            <span
              className="mt-0.5 block truncate text-xs text-muted-foreground"
              title={resumenSeleccion}
            >
              {resumenSeleccion}
            </span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
          Elegir opciones
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </span>
      </Button>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="sm:max-w-[42rem]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 pr-10 text-base">
              <span
                className="grid size-8 shrink-0 place-items-center rounded-md border border-primary/15 bg-primary/10 text-primary"
                aria-hidden="true"
              >
                <ListChecks className="size-4" />
              </span>
              <span>{ariaLabel ?? "Opciones disponibles"}</span>
            </DialogTitle>
            <DialogDescription>
              Marque las opciones que desea conservar. Solo se admiten las opciones mostradas.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">Opciones disponibles</span>
              <Badge variant="secondary" className="text-xs font-medium">
                {borrador.size} de {opciones.length} seleccionadas
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Al aplicar la selección, podrá guardar el parámetro con el botón «Guardar».
            </p>
          </div>

          <div
            role="group"
            aria-label={ariaLabel}
            data-invalid={ariaInvalid || undefined}
            className="grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto px-0.5 py-0.5 sm:grid-cols-3"
          >
            {opciones.map((opcion) => (
              <BotonOpcion
                key={opcion.valor}
                etiqueta={opcion.etiqueta}
                marcada={borrador.has(opcion.valor)}
                disabled={disabled}
                onPressedChange={(presionado) => alternarEnBorrador(opcion.valor, presionado)}
              />
            ))}
          </div>

          {borrador.size === 0 ? (
            <p role="status" className="text-sm text-destructive">
              Seleccione al menos una opción para aplicar.
            </p>
          ) : null}

          <DialogFooter className="border-t border-border/60 pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="sm:mr-auto"
              disabled={borrador.size === 0}
              onClick={() => setBorrador(new Set())}
            >
              Quitar todas
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={borrador.size === 0}
              onClick={aplicarSeleccion}
            >
              Aplicar selección
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
