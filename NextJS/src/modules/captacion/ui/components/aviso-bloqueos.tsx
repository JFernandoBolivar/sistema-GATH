import { AlertTriangle, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { BloqueoVisible, PestanaDetalle } from "../../domain/bloqueos";

/** Causa del bloqueo de las acciones, bien visible (ámbar) y con enlace a la pestaña que la resuelve (M5). */
export function AvisoBloqueos({ bloqueos, onIrAPestana }: { bloqueos: BloqueoVisible[]; onIrAPestana?: (p: PestanaDetalle) => void }) {
  if (bloqueos.length === 0) return null;
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/5 p-4 text-sm shadow-sm"
      data-testid="aviso-bloqueo"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
        <AlertTriangle className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">Hay acciones bloqueadas</p>
        <ul className="mt-2 flex flex-col gap-2">
          {bloqueos.map((b) => (
            <li
              key={b.causa}
              className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="min-w-0 break-words">
                <span className="font-medium">{b.accion}:</span> {b.causa}
              </p>
              {b.pestana && onIrAPestana ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 self-start bg-background sm:self-auto"
                  onClick={() => onIrAPestana(b.pestana as PestanaDetalle)}
                >
                  Ir a {b.etiquetaPestana}
                  <ArrowRight className="size-3.5" aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
