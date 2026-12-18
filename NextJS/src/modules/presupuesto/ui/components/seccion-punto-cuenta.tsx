"use client";

import { useState } from "react";
import { Download, ExternalLink, FileCheck2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatearFechaHora } from "@/modules/captacion/domain/formato";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import {
  describirPuntoCuenta,
  type PuntoCuenta,
  type ResultadoAccion,
} from "../../domain/solicitud";
import { abrirPdf, entregarPdf } from "../descarga";

interface Props {
  puntoCuenta: PuntoCuenta;
  onDescargar: () => Promise<ResultadoAccion<{ base64: string; nombre: string }>>;
  onAviso: (tipo: "exito" | "error", mensaje: string) => void;
  /** Muestra además «Abrir PDF» (otra pestaña), útil para quien decide. */
  conAbrir?: boolean;
  /** Texto del botón que abre el PDF en otra pestaña (para imprimirlo). */
  etiquetaAbrir?: string;
}

/** Punto de Cuenta emitido: número, estado, emisor, constancia y descarga del PDF. */
export function PuntoCuentaEmitido({
  puntoCuenta,
  onDescargar,
  onAviso,
  conAbrir = false,
  etiquetaAbrir = "Abrir PDF",
}: Props) {
  const [descargando, setDescargando] = useState(false);
  const estado = describirPuntoCuenta(puntoCuenta.estado);

  async function obtener(abrir: boolean) {
    // La ventana se abre en el gesto del usuario; si no, el navegador bloquea la apertura tras la espera.
    const ventana = abrir ? window.open("", "_blank") : null;
    setDescargando(true);
    const r = await onDescargar();
    setDescargando(false);
    if (!r.ok) {
      ventana?.close();
      onAviso("error", r.error);
      return;
    }
    if (abrir) abrirPdf(r.data.base64, ventana);
    else entregarPdf(r.data.base64, r.data.nombre);
  }

  return (
    <div className="flex flex-col gap-3" data-testid="punto-cuenta">
      <div className="flex flex-wrap items-center gap-3">
        <FileCheck2 className="size-6 text-primary" aria-hidden />
        <p className="font-mono text-lg font-bold" data-testid="punto-cuenta-numero">
          {puntoCuenta.numero}
        </p>
        <StatusBadge texto={estado.etiqueta} tono={estado.tono} />
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Emitido</dt>
          <dd className="font-medium">
            {puntoCuenta.emitidoPor ? `${puntoCuenta.emitidoPor} · ` : ""}
            {formatearFechaHora(puntoCuenta.emitidoEl)}
          </dd>
        </div>
        {puntoCuenta.decididoEl || puntoCuenta.decididoPor ? (
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Decidido</dt>
            <dd className="font-medium">
              {puntoCuenta.decididoPor ? `${puntoCuenta.decididoPor} · ` : ""}
              {formatearFechaHora(puntoCuenta.decididoEl)}
            </dd>
          </div>
        ) : null}
        {puntoCuenta.referenciaConstancia ? (
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Referencia de la constancia</dt>
            <dd className="break-words font-medium">{puntoCuenta.referenciaConstancia}</dd>
          </div>
        ) : null}
      </dl>
      {puntoCuenta.tieneDocumento ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            className="w-full sm:w-fit"
            onClick={() => void obtener(false)}
            disabled={descargando}
          >
            {descargando ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Download aria-hidden />
            )}
            Descargar PDF
          </Button>
          {conAbrir ? (
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-fit"
              onClick={() => void obtener(true)}
              disabled={descargando}
            >
              <ExternalLink aria-hidden /> {etiquetaAbrir}
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">El documento aún no está disponible.</p>
      )}
    </div>
  );
}
