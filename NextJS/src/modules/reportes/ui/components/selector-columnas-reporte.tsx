"use client";

import { ChevronDown, ChevronUp, Columns3, LockKeyhole, RotateCcw } from "lucide-react";
import { useId, useMemo } from "react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";

import {
  ANCHO_UTIL_PDF_MM,
  ETIQUETAS_GRUPO_COLUMNAS,
  MAX_COLUMNAS_PDF,
  alternarColumna,
  columnasPorDefecto,
  definicionesColumna,
  moverColumna,
  validarColumnasReporte,
  type GrupoColumnas,
} from "../../application/catalogos/columnas-reportes";

interface SelectorColumnasReporteProps {
  /** Categoría que envía el formulario (p. ej. `empleados`, `familiares`). */
  categoria: string;
  /** Claves seleccionadas en orden de impresión. */
  value: string[];
  onChange: (columnas: string[]) => void;
  disabled?: boolean;
  className?: string;
}

function mismasColumnas(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((clave, indice) => clave === b[indice]);
}

/**
 * Selector accesible de columnas del PDF: marca/desmarca por grupos y ordena
 * con botones subir/bajar (sin arrastrar). Las columnas obligatorias (cédula y
 * nombre) no se pueden desmarcar.
 */
export function SelectorColumnasReporte({
  categoria,
  value,
  onChange,
  disabled = false,
  className,
}: SelectorColumnasReporteProps) {
  const idBase = useId();
  const definiciones = definicionesColumna(categoria);
  const porClave = useMemo(
    () => new Map(definiciones.map((definicion) => [definicion.clave, definicion])),
    [definiciones],
  );
  const defaults = useMemo(() => columnasPorDefecto(categoria), [categoria]);
  const validacion = validarColumnasReporte(categoria, value);
  const grupos = useMemo(() => {
    const mapa = new Map<GrupoColumnas, typeof definiciones>();
    for (const definicion of definiciones) {
      const actual = mapa.get(definicion.grupo) ?? [];
      mapa.set(definicion.grupo, [...actual, definicion]);
    }
    return [...mapa.entries()];
  }, [definiciones]);

  const limiteAlcanzado = value.length >= MAX_COLUMNAS_PDF;
  const sinCambios = mismasColumnas(value, defaults);

  if (definiciones.length === 0) return null;

  return (
    <section
      aria-labelledby={`${idBase}-titulo`}
      className={`col-span-full min-w-0 rounded-xl border border-border/70 bg-muted/20 p-4 ${className ?? ""}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Columns3 className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`${idBase}-titulo`} className="text-sm font-semibold text-foreground">
                Columnas del PDF
              </h2>
              <Badge
                variant="outline"
                className={`tabular-nums ${limiteAlcanzado ? "border-amber-500/60 bg-amber-50 text-amber-900" : ""}`}
              >
                {value.length} / {MAX_COLUMNAS_PDF}
              </Badge>
            </div>
            <p className="mt-1 max-w-[70ch] text-xs leading-relaxed text-muted-foreground">
              Elija y ordene las columnas del próximo PDF (A4 horizontal, ancho útil{" "}
              {ANCHO_UTIL_PDF_MM} mm). Cédula y nombre son obligatorios; los textos largos se
              ajustan en varias líneas.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 shrink-0"
          onClick={() => onChange([...columnasPorDefecto(categoria)])}
          disabled={disabled || sinCambios}
        >
          <RotateCcw aria-hidden="true" />
          Restablecer
        </Button>
      </div>

      {!validacion.ok && (
        <p
          role="alert"
          className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
        >
          {validacion.error}
        </p>
      )}

      {limiteAlcanzado && validacion.ok && (
        <p className="mt-3 text-xs font-medium text-amber-900" role="status">
          Alcanzó el máximo de {MAX_COLUMNAS_PDF} columnas. Desmarque una para agregar otra.
        </p>
      )}

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          {grupos.map(([grupo, items]) => (
            <fieldset key={grupo} className="min-w-0">
              <legend className="mb-2 text-sm font-semibold text-foreground">
                {ETIQUETAS_GRUPO_COLUMNAS[grupo]}
              </legend>
              <div className="grid min-w-0 grid-cols-1 gap-1.5 sm:grid-cols-2">
                {items.map((definicion) => {
                  const marcada = value.includes(definicion.clave);
                  const checkboxId = `${idBase}-col-${definicion.clave}`;
                  const bloqueada =
                    disabled || definicion.obligatoria || (!marcada && limiteAlcanzado);
                  return (
                    <div
                      key={definicion.clave}
                      className={`flex min-h-11 min-w-0 items-start gap-2.5 rounded-md border px-2.5 py-2 transition-colors ${
                        marcada
                          ? "border-primary/25 bg-background"
                          : "border-transparent hover:bg-background/70"
                      }`}
                    >
                      <Checkbox
                        id={checkboxId}
                        className="mt-0.5"
                        checked={marcada}
                        onCheckedChange={(estado) =>
                          onChange(
                            alternarColumna(categoria, value, definicion.clave, estado === true),
                          )
                        }
                        disabled={bloqueada}
                        aria-describedby={
                          definicion.obligatoria ? `${checkboxId}-obligatoria` : undefined
                        }
                      />
                      <label
                        htmlFor={checkboxId}
                        className={`min-w-0 flex-1 cursor-pointer text-sm leading-snug ${
                          bloqueada && !marcada ? "text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        <span className="break-words">{definicion.etiqueta}</span>
                      </label>
                      {definicion.obligatoria && (
                        <span
                          id={`${checkboxId}-obligatoria`}
                          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary"
                          title="Columna obligatoria"
                        >
                          <LockKeyhole className="size-3" aria-hidden="true" />
                          <span className="hidden sm:inline">Obligatoria</span>
                          <span className="sr-only sm:hidden">Obligatoria</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="min-w-0 rounded-lg border border-border/70 bg-background p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">Orden en el PDF</h3>
            <span className="text-xs text-muted-foreground">De izquierda a derecha</span>
          </div>
          {value.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
              Seleccione al menos una columna para ver el orden.
            </p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {value.map((clave, indice) => {
                const definicion = porClave.get(clave);
                const etiqueta = definicion?.etiqueta ?? clave;
                return (
                  <li
                    key={clave}
                    className="flex min-h-11 min-w-0 items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-2"
                  >
                    <span
                      className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold tabular-nums text-primary"
                      aria-hidden="true"
                    >
                      {indice + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-sm text-foreground">
                      {etiqueta}
                      {definicion?.obligatoria && (
                        <LockKeyhole
                          className="ml-1.5 inline size-3 text-primary"
                          aria-label="Obligatoria"
                        />
                      )}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Subir ${etiqueta}`}
                        title="Subir"
                        disabled={disabled || indice === 0}
                        onClick={() => onChange(moverColumna(value, indice, -1))}
                      >
                        <ChevronUp aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Bajar ${etiqueta}`}
                        title="Bajar"
                        disabled={disabled || indice === value.length - 1}
                        onClick={() => onChange(moverColumna(value, indice, 1))}
                      >
                        <ChevronDown aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
