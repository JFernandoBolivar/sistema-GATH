"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

interface Props {
  etiqueta: string;
  total: number;
  offset: number;
  limite: number;
  onOffset: (offset: number) => void;
  /** Tamaños de página permitidos (10/50). */
  tamanos?: readonly number[];
  onLimite?: (limite: number) => void;
}

/** Paginación con «Mostrando X a Y de Z», anterior/siguiente y selector de tamaño (aria-live). */
export function PaginacionNav({ etiqueta, total, offset, limite, onOffset, tamanos, onLimite }: Props) {
  const desde = total === 0 ? 0 : offset + 1;
  const hasta = Math.min(offset + limite, total);
  return (
    <nav aria-label={etiqueta} className="flex flex-wrap items-center justify-between gap-3">
      <p role="status" aria-live="polite" className="text-base text-muted-foreground">
        Mostrando {desde} a {hasta} de {total}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {tamanos && onLimite ? (
          <span className="flex items-center gap-2 text-base">
            Filas
            <Select value={String(limite)} onValueChange={(valor) => onLimite(Number(valor))}>
              <SelectTrigger size="sm" className="w-20" aria-label="Filas por página">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tamanos.map((t) => (
                  <SelectItem key={t} value={String(t)}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </span>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={offset === 0}
          onClick={() => onOffset(Math.max(0, offset - limite))}
        >
          <ChevronLeft aria-hidden /> Anterior
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={offset + limite >= total}
          onClick={() => onOffset(offset + limite)}
        >
          Siguiente <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}
