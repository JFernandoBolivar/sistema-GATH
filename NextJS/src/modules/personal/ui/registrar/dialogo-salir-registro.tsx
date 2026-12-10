"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { Button } from "@/shared/ui/components/button";

export function DialogoSalirRegistro({
  abierto,
  puedeGuardar = true,
  onSeguir,
  onGuardarSalir,
  onDescartarSalir,
}: {
  abierto: boolean;
  puedeGuardar?: boolean;
  onSeguir: () => void;
  onGuardarSalir: () => void;
  onDescartarSalir: () => void;
}) {
  return (
    <AlertDialog open={abierto} onOpenChange={(valor) => !valor && onSeguir()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Salir del registro?</AlertDialogTitle>
          <AlertDialogDescription>
            Puedes guardar un borrador para continuar después desde este mismo usuario.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
          <AlertDialogCancel className="min-h-11" onClick={onSeguir}>
            Seguir aquí
          </AlertDialogCancel>
          <Button type="button" variant="outline" className="min-h-11" onClick={onDescartarSalir}>
            Salir sin guardar
          </Button>
          <AlertDialogAction className="min-h-11" onClick={onGuardarSalir} disabled={!puedeGuardar}>
            Guardar y salir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
