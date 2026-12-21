"use client";

import { Button } from "@/shared/ui/components/button";
import { ScrollArea } from "@/shared/ui/components/scroll-area";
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
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onQuitarTodos}
            disabled={disabled}
            className="min-h-9 px-1.5 text-xs font-medium text-muted-foreground hover:text-destructive"
          >
            Quitar todos
          </Button>
        ) : null}
      </div>
      <ScrollArea className="max-h-24 w-full" role="group" aria-label={titulo}>
        <div className="flex flex-wrap gap-1.5 pr-1">
          {items.map((item) => (
            <Badge
              key={item.id}
              variant="secondary"
              className="max-w-[18rem] gap-1 py-1"
              title={item.etiqueta}
            >
              <span className="truncate">{item.etiqueta}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onQuitar(item.id)}
                aria-label={`Quitar ${item.etiqueta}`}
                disabled={disabled}
                className="size-6 shrink-0 rounded-full p-0 hover:text-destructive"
              >
                <X aria-hidden className="size-3" />
              </Button>
            </Badge>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
