"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copiarPeriodoAction } from "../../infrastructure/actions/periodos-actions";

/** Diálogo único para copiar un período a un nuevo borrador (listado y detalle). */
export function DialogoCopiarPeriodo({
  periodo,
  onCerrar,
  onCopiado,
}: {
  periodo: { id: string; nombre: string };
  onCerrar: () => void;
  onCopiado: () => void;
}) {
  const [nombre, setNombre] = useState(`Copia de ${periodo.nombre}`);
  const [apertura, setApertura] = useState("");
  const [cierre, setCierre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function copiar() {
    setError(null);
    if (!nombre.trim()) return setError("Indique el nombre del nuevo período.");
    if (!apertura || !cierre) return setError("Indique la fecha de apertura y la de cierre.");
    iniciar(async () => {
      const r = await copiarPeriodoAction(periodo.id, {
        nombre,
        fechaApertura: apertura,
        fechaCierre: cierre,
      });
      if (!r.ok) return setError(r.error);
      toast.success("Período copiado. El nuevo período quedó en borrador.");
      onCopiado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Copiar período</DialogTitle>
          <DialogDescription>
            Se copian los cargos, requisitos y documentos. El nuevo período queda en borrador para
            que lo ajuste antes de abrirlo.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cop-nombre">Nombre *</Label>
            <Input
              id="cop-nombre"
              value={nombre}
              maxLength={160}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cop-apertura">Apertura *</Label>
              <Input
                id="cop-apertura"
                type="datetime-local"
                value={apertura}
                onChange={(e) => setApertura(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cop-cierre">Cierre *</Label>
              <Input
                id="cop-cierre"
                type="datetime-local"
                value={cierre}
                onChange={(e) => setCierre(e.target.value)}
              />
            </div>
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="button" onClick={copiar} disabled={pendiente}>
            {pendiente ? "Copiando…" : "Copiar período"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
