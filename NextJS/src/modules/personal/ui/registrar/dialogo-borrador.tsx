"use client";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import type { BorradorRegistroDTO } from "../../application/dtos/borrador-registro-dto";

function fechaLegible(valor: string | null): string {
  if (!valor) return "hace un momento";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "hace un momento";
  return fecha.toLocaleString("es-VE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DialogoBorrador({
  borrador,
  onContinuar,
  onDescartar,
}: {
  borrador: BorradorRegistroDTO;
  onContinuar: () => void;
  onDescartar: () => void;
}) {
  return (
    <Dialog open>
      <DialogContent showCloseButton={false} className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Tienes un borrador sin terminar</DialogTitle>
          <DialogDescription>
            Guardado el {fechaLegible(borrador.actualizadoEn)} en el paso {borrador.paso + 1}.
            Puedes continuar donde quedaste o empezar de nuevo.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={onDescartar}>
            Empezar de nuevo
          </Button>
          <Button type="button" className="min-h-11" onClick={onContinuar}>
            Continuar borrador
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
