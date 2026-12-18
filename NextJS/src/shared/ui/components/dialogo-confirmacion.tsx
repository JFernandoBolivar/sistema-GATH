"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  abierto: boolean;
  titulo: string;
  descripcion?: ReactNode;
  etiquetaConfirmar?: string;
  etiquetaCancelar?: string;
  peligro?: boolean;
  pendiente?: boolean;
  /** Error de la operación: se muestra DENTRO del diálogo para que la persona sepa por qué no se aplicó. */
  error?: string | null;
  onConfirmar: () => void;
  onCancelar: () => void;
  children?: ReactNode;
}

/** Confirmación de una acción con consecuencia explícita, error visible dentro y bloqueo mientras se aplica. */
export function DialogoConfirmacion({
  abierto,
  titulo,
  descripcion,
  etiquetaConfirmar = "Confirmar",
  etiquetaCancelar = "Cancelar",
  peligro = false,
  pendiente = false,
  error,
  onConfirmar,
  onCancelar,
  children,
}: Props) {
  return (
    <AlertDialog open={abierto} onOpenChange={(a) => (!a && !pendiente ? onCancelar() : undefined)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          {descripcion ? (
            <AlertDialogDescription asChild>
              <div className="text-sm text-muted-foreground">{descripcion}</div>
            </AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        {children ? <div className="flex flex-col gap-3 text-sm">{children}</div> : null}
        {error ? (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pendiente} onClick={onCancelar}>
            {etiquetaCancelar}
          </AlertDialogCancel>
          <Button
            type="button"
            variant={peligro ? "destructive" : "default"}
            disabled={pendiente}
            onClick={(e) => {
              e.preventDefault();
              onConfirmar();
            }}
          >
            {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {etiquetaConfirmar}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Botón de confirmación que conserva el estilo del AlertDialog cuando se usa dentro de su footer. */
export function claseBotonConfirmacion(peligro?: boolean) {
  return cn(peligro && "bg-destructive text-destructive-foreground hover:bg-destructive/90");
}
