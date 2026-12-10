"use client";

import { X } from "lucide-react";
import { Badge } from "@/shared/ui/components/badge";

export interface ItemSeleccionado {
  id: string;
  etiqueta: string;
}

/**
 * Lista acotada de seleccionados: los chips viven en un área con scroll propio para que
 * marcar decenas de personas no empuje el resto del formulario ni haga crecer el modal.
 */
export function ListaSeleccionados({
  items,
  onQuitar,
  onQuitarTodos,
  titulo = "Seleccionados",
  disabled,
}: {
  items: ItemSeleccionado[];
  onQuitar: (id: string) => void;
  onQuitarTodos?: () => void;
  titulo?: string;
  disabled?: boolean;
}) {
  if (items.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5 rounded-lg bg-muted p-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {titulo} ({items.length})
        </span>
        {onQuitarTodos ? (
          <button
            type="button"
            onClick={onQuitarTodos}
            disabled={disabled}
            className="min-h-9 rounded px-1.5 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
          >
            Quitar todos
          </button>
        ) : null}
      </div>
      <div
        role="group"
        aria-label={titulo}
        className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto pr-1"
      >
        {items.map((item) => (
          <Badge
            key={item.id}
            variant="secondary"
            className="max-w-[18rem] gap-1 py-1"
            title={item.etiqueta}
          >
            <span className="truncate">{item.etiqueta}</span>
            <button
              type="button"
              onClick={() => onQuitar(item.id)}
              aria-label={`Quitar ${item.etiqueta}`}
              disabled={disabled}
              className="shrink-0 rounded-full p-1.5 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none"
            >
              <X aria-hidden className="size-3" />
            </button>
          </Badge>
        ))}
      </div>
    </div>
  );
}
