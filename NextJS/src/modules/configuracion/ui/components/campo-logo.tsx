"use client";

/**
 * Campo de carga de una imagen de identidad (web o PDF). Reutiliza
 * `FileUpload` (drag-and-drop real), añade vista previa, historial de versiones
 * y la acción de restablecer al valor predeterminado.
 */
import { useEffect, useState, useTransition } from "react";
import { Image as ImageIcon, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { FileUpload } from "@/shared/ui/components/file-upload";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";

import type { ConfiguracionVisualDTO } from "../../application/dtos/configuracion-visual-dto";
import type { CampoLogo } from "../../domain/ports/repo-configuracion-visual";
import {
  restablecerLogoConfiguracionAction,
  subirLogoConfiguracionAction,
} from "../../infrastructure/actions/configuracion-actions";
import { VersionesImagenDialog } from "./versiones-imagen-dialog";

export function CampoLogoUpload({
  campo,
  etiqueta,
  descripcion,
  urlActual,
  urlRespaldo = null,
  predeterminado = false,
  deshabilitado,
  onSubido,
}: {
  campo: CampoLogo;
  etiqueta: string;
  descripcion?: string;
  urlActual: string | null;
  /** Asset local que se muestra cuando no hay imagen personalizada. */
  urlRespaldo?: string | null;
  predeterminado?: boolean;
  deshabilitado?: boolean;
  onSubido: (config: ConfiguracionVisualDTO) => void;
}) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previewLocal, setPreviewLocal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [revision, setRevision] = useState(0);
  const [confirmarRestablecer, setConfirmarRestablecer] = useState(false);

  useEffect(() => {
    if (!archivo) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreviewLocal(null);
      return;
    }
    const url = URL.createObjectURL(archivo);
    setPreviewLocal(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const manejarSeleccion = (file: File | null) => {
    setError(null);
    setArchivo(file);
    if (!file) return;

    startTransition(async () => {
      const resultado = await subirLogoConfiguracionAction(campo, file);
      if (resultado && typeof resultado === "object" && "error" in resultado) {
        const err = resultado as { error: string; errores?: Record<string, string[]> };
        setError(err.errores?.archivo?.[0] ?? err.error);
        setArchivo(null);
        return;
      }
      toast.success(`${etiqueta} actualizado correctamente.`);
      onSubido(resultado as ConfiguracionVisualDTO);
      setRevision((r) => r + 1);
      setArchivo(null);
    });
  };

  const restablecer = () => {
    startTransition(async () => {
      const resultado = await restablecerLogoConfiguracionAction(campo);
      if (resultado && typeof resultado === "object" && "error" in resultado) {
        setError((resultado as { error: string }).error);
        setConfirmarRestablecer(false);
        return;
      }
      toast.success(`${etiqueta} restablecido al valor predeterminado.`);
      onSubido(resultado as ConfiguracionVisualDTO);
      setRevision((r) => r + 1);
      setConfirmarRestablecer(false);
    });
  };

  const urlConRevision =
    urlActual && revision > 0
      ? `${urlActual}${urlActual.includes("?") ? "&" : "?"}v=${revision}`
      : urlActual;
  const previewMostrado = previewLocal ?? urlConRevision ?? urlRespaldo;
  const usaRespaldo = !urlActual;

  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card/60 p-4 shadow-xs transition-all hover:border-border/80">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">{etiqueta}</p>
          {descripcion && <p className="mt-0.5 text-xs text-muted-foreground">{descripcion}</p>}
        </div>
        {predeterminado ? (
          <Badge variant="outline" className="shrink-0 text-[10px] text-muted-foreground">
            Predeterminado
          </Badge>
        ) : (
          <Badge variant="secondary" className="shrink-0 text-[10px] font-medium">
            Personalizada
          </Badge>
        )}
      </div>

      <div className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-lg border border-border/80 bg-muted/40 p-2">
        {previewMostrado ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local/API
          <img
            src={previewMostrado}
            alt={`Vista previa de ${etiqueta}`}
            className="h-full w-full object-contain drop-shadow-xs"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
            <ImageIcon className="size-8 opacity-40" aria-hidden />
            <span className="text-[11px]">Sin imagen configurada</span>
          </div>
        )}
      </div>

      <div className={`relative ${deshabilitado ? "pointer-events-none opacity-50" : ""}`}>
        <FileUpload
          accept="image/png,image/jpeg,image/webp"
          formatos="PNG, JPG o WebP · máx. 5 MB"
          label={isPending ? "Subiendo..." : "Subir o reemplazar imagen"}
          value={archivo}
          onChange={manejarSeleccion}
        />
        {isPending && (
          <div className="absolute inset-0 flex items-center justify-center rounded-md bg-background/80 backdrop-blur-xs">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <VersionesImagenDialog
          campo={campo}
          etiqueta={etiqueta}
          deshabilitado={deshabilitado}
          recarga={revision}
          onRestaurada={(cfg) => {
            onSubido(cfg);
            setRevision((r) => r + 1);
          }}
        />
        {!usaRespaldo && !deshabilitado && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirmarRestablecer(true)}
          >
            <RotateCcw className="mr-1 size-4" />
            Restablecer
          </Button>
        )}
      </div>

      {usaRespaldo && !deshabilitado ? (
        <p className="text-[11px] text-muted-foreground">
          Se muestra la imagen de respaldo hasta que cargues una propia.
        </p>
      ) : null}

      {deshabilitado && (
        <p className="text-[11px] italic text-muted-foreground/80">
          Solo lectura en modo Genérico. Seleccione &quot;Institucional (Fijo)&quot; para personalizar.
        </p>
      )}

      <Dialog open={confirmarRestablecer} onOpenChange={setConfirmarRestablecer}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Restablecer imagen</DialogTitle>
            <DialogDescription>
              Se quitará la {etiqueta.toLowerCase()} personalizada y se usará la imagen
              predeterminada del sistema. El historial de versiones se conserva.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmarRestablecer(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={restablecer} disabled={isPending}>
              {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Restablecer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
