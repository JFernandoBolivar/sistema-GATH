"use client";

import { useState } from "react";
import { CheckCircle2, Download, FileText, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatearFechaHora, formatearTamano } from "@/modules/captacion/domain/formato";
import type { Constancia, ResultadoAccion } from "../../domain/solicitud";
import { entregarPdf } from "../descarga";

interface Props {
  constancia: Constancia;
  /** Descarga del adjunto PDF; ausente = sin botón. */
  onDescargar?: () => Promise<ResultadoAccion<{ base64: string; nombre: string }>>;
  onAviso: (tipo: "exito" | "error", mensaje: string) => void;
}

/** Constancia ya declarada: referencia, quién y cuándo, y el adjunto descargable. */
export function ConstanciaDeclarada({ constancia, onDescargar, onAviso }: Props) {
  const [descargando, setDescargando] = useState(false);

  async function descargar() {
    if (!onDescargar) return;
    setDescargando(true);
    const r = await onDescargar();
    setDescargando(false);
    if (!r.ok) {
      onAviso("error", r.error);
      return;
    }
    entregarPdf(r.data.base64, r.data.nombre);
  }

  return (
    <div className="flex flex-col gap-4" data-testid="constancia-declarada">
      <div className="flex flex-col gap-4 rounded-xl border border-success/30 bg-success-soft/40 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-success shadow-sm ring-1 ring-success/20">
            <CheckCircle2 className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Referencia declarada
            </p>
            <p
              className="break-words text-lg font-bold leading-tight"
              data-testid="constancia-referencia"
            >
              {constancia.referencia}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Declarada por{" "}
              <span className="font-medium text-foreground">
                {constancia.declaradoPorNombre || "—"}
                {constancia.declaradoPorCedula ? ` (C.I. ${constancia.declaradoPorCedula})` : ""}
              </span>
              {" · "}
              {formatearFechaHora(constancia.fecha)}
            </p>
          </div>
        </div>
        {constancia.tieneAdjunto && onDescargar ? (
          <Button
            type="button"
            variant="outline"
            className="w-full shrink-0 bg-card sm:w-fit"
            onClick={descargar}
            disabled={descargando}
          >
            {descargando ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Download aria-hidden />
            )}
            Descargar PDF
            {constancia.adjuntoTamano ? ` (${formatearTamano(constancia.adjuntoTamano)})` : ""}
          </Button>
        ) : (
          <p className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
            <FileText className="size-4" aria-hidden />{" "}
            {constancia.tieneAdjunto ? "Tiene adjunto." : "Sin adjunto."}
          </p>
        )}
      </div>

      {constancia.observaciones ? (
        <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Observaciones
          </p>
          <p className="mt-1 whitespace-pre-line break-words text-sm text-pretty">
            {constancia.observaciones}
          </p>
        </div>
      ) : null}
    </div>
  );
}
