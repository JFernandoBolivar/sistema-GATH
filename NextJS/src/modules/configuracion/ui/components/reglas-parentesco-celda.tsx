"use client";

/** Celda compacta de reglas de un parentesco: dos etiquetas y el resto en un detalle. */
import { FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ReglaParentescoDTO } from "../../application/dtos/reglas-catalogos-dto";

export function resumenReglas(p: ReglaParentescoDTO): string[] {
  const items: string[] = [];
  if (p.es_hijo) items.push("Hijo");
  if (p.menor_a_cargo) items.push("Menor a cargo");
  if (p.sin_cedula_hasta_edad != null) items.push(`Sin cédula < ${p.sin_cedula_hasta_edad}`);
  if (p.edad_minima != null) items.push(`Edad ≥ ${p.edad_minima}`);
  if (p.diferencia_minima != null && p.diferencia_tipo !== "NINGUNA") {
    items.push(`Dif. ≥ ${p.diferencia_minima} ${p.diferencia_tipo === "MENOR" ? "menor" : "mayor"}`);
  }
  if (p.sexo_permitido) items.push(`Sexo ${p.sexo_permitido}`);
  return items;
}

/**
 * Muestra como máximo dos etiquetas. El resto y el soporte sugerido se abren en
 * un detalle emergente, de modo que la fila no crece con muchas reglas.
 */
export function ReglasParentescoCelda({ parentesco }: { parentesco: ReglaParentescoDTO }) {
  const reglas = resumenReglas(parentesco);
  const visibles = reglas.slice(0, 2);
  const restantes = reglas.length - visibles.length;
  const tieneDetalle = restantes > 0 || Boolean(parentesco.soporte_sugerido);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1">
        {parentesco.activo ? null : (
          <Badge variant="outline" className="border-rose-400 text-[10px] text-rose-700 dark:text-rose-300">
            Inactivo
          </Badge>
        )}
        {visibles.map((texto) => (
          <Badge key={texto} variant="secondary" className="text-[10px] font-normal">
            {texto}
          </Badge>
        ))}
        {reglas.length === 0 ? (
          <span className="text-xs text-muted-foreground">Sin reglas</span>
        ) : null}
        {tieneDetalle ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="h-6 gap-1 px-2 text-[11px]">
                <FileText className="size-3" aria-hidden="true" />
                {restantes > 0 ? `+${restantes} más` : "Ver detalle"}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="max-h-72 w-72 overflow-y-auto">
              <p className="text-sm font-semibold">Reglas configuradas</p>
              {reglas.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {reglas.map((texto) => (
                    <li key={texto} className="flex items-start gap-2 text-sm">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{texto}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Sin reglas configuradas.</p>
              )}
              {parentesco.soporte_sugerido ? (
                <p className="mt-3 border-t pt-2 text-xs text-muted-foreground">
                  Soporte sugerido:{" "}
                  <span className="font-medium text-foreground">{parentesco.soporte_sugerido}</span>
                </p>
              ) : null}
            </PopoverContent>
          </Popover>
        ) : null}
      </div>
    </div>
  );
}
