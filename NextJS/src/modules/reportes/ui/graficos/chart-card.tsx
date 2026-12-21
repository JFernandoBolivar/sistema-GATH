"use client";

/**
 * Tarjeta de un gráfico del panel: título, descripción, alternativa en tabla y
 * descarga del PDF de solo ese gráfico. Mantiene estados de carga, error y
 * vacío para que ninguna tarjeta rompa el tablero.
 */
import { useState } from "react";
import { BarChart3, Download, Loader2, Table2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ChartTable, type TablaGrafico } from "./chart-table";

export interface ChartCardProps {
  titulo: string;
  descripcion?: string;
  ariaLabel: string;
  tabla: TablaGrafico;
  /** Genera y descarga el PDF de esta tarjeta. */
  onPdf: () => Promise<void>;
  cargando?: boolean;
  error?: string | null;
  vacio?: boolean;
  children: React.ReactNode;
}

export function ChartCard({
  titulo,
  descripcion,
  ariaLabel,
  tabla,
  onPdf,
  cargando = false,
  error = null,
  vacio = false,
  children,
}: ChartCardProps) {
  const [verTabla, setVerTabla] = useState(false);
  const [generando, setGenerando] = useState(false);
  const hayDatos = !cargando && !error && !vacio;

  const descargar = async () => {
    if (generando) return;
    setGenerando(true);
    try {
      await onPdf();
    } finally {
      setGenerando(false);
    }
  };

  return (
    <Card className="h-full min-w-0 border-border/60 shadow-sm">
      <CardHeader className="gap-2 pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-balance text-base">{titulo}</CardTitle>
            {descripcion ? (
              <CardDescription className="mt-1 text-pretty text-xs">{descripcion}</CardDescription>
            ) : null}
          </div>
          {hayDatos ? (
            <div className="flex shrink-0 gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={verTabla}
                onClick={() => setVerTabla((valor) => !valor)}
                className="h-9"
              >
                {verTabla ? <BarChart3 aria-hidden /> : <Table2 aria-hidden />}
                {verTabla ? "Ver gráfico" : "Ver como tabla"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void descargar()}
                disabled={generando}
                aria-label={`Descargar PDF: ${titulo}`}
                className="h-9"
              >
                {generando ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Download className="size-4" aria-hidden />
                )}
                PDF
              </Button>
            </div>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="min-w-0 flex-1">
        {cargando ? (
          <Skeleton className="h-[320px] w-full rounded-lg" />
        ) : error ? (
          <p role="alert" className="py-10 text-center text-sm text-destructive">
            {error}
          </p>
        ) : vacio ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Sin datos para los filtros seleccionados.
          </p>
        ) : verTabla ? (
          <ChartTable {...tabla} />
        ) : (
          <div
            role="group"
            aria-roledescription="gráfico"
            aria-label={ariaLabel}
            className="min-w-0"
          >
            {children}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
