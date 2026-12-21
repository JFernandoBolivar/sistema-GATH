"use client";

import React from "react";
import { Filter, RotateCcw, Search, SlidersHorizontal, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Card, CardContent } from "@/shared/ui/components/card";
import { Input } from "@/shared/ui/components/input";
import { FiltrosColapsables } from "@/shared/ui/components/filtros-movil-colapsable";
import { useMediaQuery } from "@/shared/hooks/use-media-query";

export interface FiltroActivoChip {
  id: string;
  label: string;
  valorLegible: string;
  onRemover: () => void;
}

export interface BarraFiltrosProps {
  /** Valor del campo de búsqueda rápida (opcional) */
  busqueda?: string;
  /** Callback al cambiar el texto de búsqueda */
  onBusquedaChange?: (valor: string) => void;
  /** Texto placeholder de la búsqueda */
  placeholderBusqueda?: string;
  /** Tipo de teclado que abre el campo de búsqueda en móvil. */
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];

  /** Total de registros/resultados tras aplicar los filtros */
  totalResultados?: number;
  /** Etiqueta descriptiva del conteo (p. ej. "reportes", "resultados") */
  etiquetaResultados?: string;

  /** Indica si hay al menos un filtro o búsqueda activa */
  hayFiltrosActivos?: boolean;
  /** Callback para restablecer todos los filtros a su estado inicial */
  onLimpiarFiltros?: () => void;

  /** Filtros de los campos (sin contar la búsqueda). Si no se pasa, se cuentan los chips. */
  conteoFiltrosActivos?: number;

  /** Lista de chips de filtros activos para mostrar y permitir deseleccionar individualmente */
  chipsActivos?: FiltroActivoChip[];

  /** Campos de filtro (selects, fechas, toggles) estructurados */
  children?: React.ReactNode;

  /** Acciones adicionales en la fila superior (p. ej. botón actualizar o exportar) */
  accionesSuperiores?: React.ReactNode;

  /** Título del bloque de filtros en vista móvil colapsable */
  tituloFiltrosMovil?: string;

  /**
   * Cabecera opcional del panel. Al indicarla, el contador y «Limpiar filtros»
   * se mueven a la cabecera y la búsqueda ocupa una fila completa.
   */
  titulo?: string;
  /** Línea de apoyo de la cabecera (qué se puede filtrar). */
  descripcion?: string;
  /** Ícono de la cabecera. */
  icono?: LucideIcon;
  /** Columnas de los filtros en escritorio. Por defecto, 4. */
  columnasEscritorio?: 2 | 3 | 4 | 5;

  /** Clases CSS adicionales para el contenedor principal */
  className?: string;
}

/**
 * Componente compartido BarraFiltros (FIX-DIS1).
 *
 * Provee un diseño unificado y profesional para bandejas de consulta:
 *  - Cabecera opcional con ícono, título, contador y «Limpiar filtros».
 *  - Búsqueda rápida con icono y contador de resultados.
 *  - Fila de filtros: grilla responsive (1 col teléfono, 2 tablet, 2–4 PC) con altura estandarizada.
 *  - Chips removibles: Indicador visual de los filtros actualmente aplicados bajo la barra.
 *  - Soporte móvil: Integrado con FiltrosColapsables para optimizar espacio en pantallas táctiles.
 */
export function BarraFiltros({
  busqueda,
  onBusquedaChange,
  placeholderBusqueda = "Buscar por cédula, nombre o descripción…",
  inputMode,
  totalResultados,
  etiquetaResultados = "resultados",
  hayFiltrosActivos = false,
  onLimpiarFiltros,
  chipsActivos = [],
  conteoFiltrosActivos,
  children,
  accionesSuperiores,
  tituloFiltrosMovil = "Filtros de consulta",
  titulo,
  descripcion,
  icono: Icono = SlidersHorizontal,
  columnasEscritorio = 4,
  className,
}: BarraFiltrosProps) {
  const tieneBusqueda = onBusquedaChange !== undefined;
  const conteoChips = conteoFiltrosActivos ?? chipsActivos.length;
  // Un solo árbol: en móvil se colapsa, en escritorio se muestra la grilla.
  const esMovil = useMediaQuery("(max-width: 639px)");

  const clasesGrilla =
    columnasEscritorio === 2
      ? "sm:grid-cols-2"
      : columnasEscritorio === 3
        ? "sm:grid-cols-2 lg:grid-cols-3"
        : columnasEscritorio === 5
          ? "sm:grid-cols-2 xl:grid-cols-5"
          : "sm:grid-cols-2 lg:grid-cols-4";

  const contador =
    totalResultados !== undefined ? (
      <Badge
        variant="outline"
        className={cn(
          "h-8 shrink-0 gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium",
          hayFiltrosActivos
            ? "border-primary/25 bg-primary/10 text-primary"
            : "border-border/60 bg-muted/40 text-muted-foreground",
        )}
      >
        <span className="font-semibold tabular-nums text-foreground">{totalResultados}</span>
        {etiquetaResultados}
      </Badge>
    ) : null;

  const limpiar =
    hayFiltrosActivos && onLimpiarFiltros ? (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onLimpiarFiltros}
        className="min-h-11 gap-1.5 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
        title="Restablecer todos los filtros a sus valores iniciales"
        aria-label="Limpiar todos los filtros"
      >
        <RotateCcw className="size-3.5" aria-hidden="true" />
        <span>Limpiar filtros</span>
      </Button>
    ) : null;

  const campoBusqueda = tieneBusqueda ? (
    <div className="relative min-w-0 flex-1">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        inputMode={inputMode}
        autoComplete="off"
        value={busqueda ?? ""}
        onChange={(e) => onBusquedaChange(e.target.value)}
        placeholder={placeholderBusqueda}
        className="h-11 w-full border-input bg-background pl-9 pr-9 text-base shadow-xs sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
        aria-label={placeholderBusqueda}
      />
      {busqueda && busqueda.length > 0 && (
        <button
          type="button"
          onClick={() => onBusquedaChange("")}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          aria-label="Borrar texto de búsqueda"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  ) : null;

  return (
    <div className={cn("space-y-3", className)}>
      <Card
        className={cn("overflow-hidden border-border/60 bg-card shadow-sm", titulo && "gap-0 py-0")}
      >
        {titulo ? (
          <div className="flex flex-col gap-3 border-b border-border/60 bg-muted/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary"
                aria-hidden="true"
              >
                <Icono className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold leading-5 text-foreground">{titulo}</h2>
                {descripcion ? (
                  <p className="line-clamp-2 text-xs text-muted-foreground sm:truncate">
                    {descripcion}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {contador}
              {limpiar}
              {accionesSuperiores}
            </div>
          </div>
        ) : null}

        <CardContent className="space-y-4 p-4">
          {/* Fila superior: búsqueda ancha; sin cabecera, también contador y limpiar */}
          {tieneBusqueda || (!titulo && (contador || limpiar || accionesSuperiores)) ? (
            <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
              {campoBusqueda}
              {!titulo ? (
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:flex-nowrap sm:shrink-0 sm:justify-end">
                  {contador}
                  {limpiar}
                  {accionesSuperiores}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Fila de controles de filtros: colapsable en móvil y grilla directa en escritorio */}
          {children ? (
            esMovil ? (
              <FiltrosColapsables
                conteoActivos={conteoChips}
                titulo={tituloFiltrosMovil}
                className="border-0 bg-transparent p-0 shadow-none"
              >
                <div className="grid grid-cols-1 gap-3 pt-3">{children}</div>
              </FiltrosColapsables>
            ) : (
              <div className={cn("grid gap-4 pt-1", clasesGrilla)}>{children}</div>
            )
          ) : null}
        </CardContent>
      </Card>

      {/* Fila inferior: Chips de filtros activos removibles */}
      {chipsActivos.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5 px-1 py-0.5 text-xs"
          role="region"
          aria-label="Filtros aplicados actualmente"
        >
          <span className="mr-1 flex items-center gap-1 font-medium text-muted-foreground">
            <Filter className="size-3 text-primary" aria-hidden="true" />
            Filtros aplicados:
          </span>
          {chipsActivos.map((chip) => (
            <Badge
              key={chip.id}
              variant="secondary"
              className="inline-flex items-center gap-1.5 border border-border/40 bg-secondary/80 px-2.5 py-1 text-xs font-normal text-secondary-foreground shadow-2xs transition-colors hover:bg-secondary"
            >
              <span className="font-semibold text-foreground/80">{chip.label}:</span>
              <span>{chip.valorLegible}</span>
              <button
                type="button"
                onClick={chip.onRemover}
                className="ml-0.5 cursor-pointer rounded-full p-1.5 transition-colors hover:bg-background/80 hover:text-destructive focus:outline-none focus:ring-1 focus:ring-ring"
                aria-label={`Quitar filtro ${chip.label}: ${chip.valorLegible}`}
                title={`Quitar filtro ${chip.label}`}
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </Badge>
          ))}
          {hayFiltrosActivos && onLimpiarFiltros && (
            <button
              type="button"
              onClick={onLimpiarFiltros}
              className="ml-1 cursor-pointer text-xs text-muted-foreground underline decoration-dotted underline-offset-2 hover:text-destructive focus:outline-none"
            >
              Borrar todos
            </button>
          )}
        </div>
      )}
    </div>
  );
}
