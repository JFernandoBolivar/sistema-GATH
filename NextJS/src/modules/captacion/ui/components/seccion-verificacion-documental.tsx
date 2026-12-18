"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import { CheckCircle2, FileCheck2, Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { PERMISOS_POSTULACION } from "@/shared/lib/permisos-postulacion";
import {
  ESTADO_VERIFICACION,
  ETAPA_DOCUMENTO,
  type EstadoVerificacion,
  type VerificacionDocumentoDTO,
} from "../../domain/periodo";
import {
  marcarVerificacionAction,
  verificacionDocumentalAction,
} from "../../infrastructure/actions/periodos-actions";
import { PanelExcepcionesDocumentales } from "./panel-excepciones-documentales";

function FilaVerificacion({
  expedienteId,
  doc,
  puede,
  abierto,
  onToggle,
  onGuardado,
}: {
  expedienteId: string;
  doc: VerificacionDocumentoDTO;
  puede: boolean;
  abierto: boolean;
  onToggle: () => void;
  onGuardado: () => void;
}) {
  const [estado, setEstado] = useState<EstadoVerificacion>(doc.estado);
  const [observaciones, setObservaciones] = useState(doc.observaciones);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    setError(null);
    iniciar(async () => {
      const r = await marcarVerificacionAction(
        expedienteId,
        doc.documentoRequeridoId,
        estado,
        observaciones,
      );
      if (!r.ok) return setError(r.error);
      toast.success("Verificación guardada.");
      onGuardado();
      onToggle();
    });
  }

  const badge = ESTADO_VERIFICACION[doc.estado];
  const idForm = `ver-form-${doc.documentoRequeridoId}`;

  return (
    <li className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <FileCheck2 className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="break-words">{doc.documentoNombre}</span>
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {doc.documentoTipo} · {ETAPA_DOCUMENTO[doc.documentoEtapa]} ·{" "}
            {doc.documentoObligatorio ? "Obligatorio" : "Opcional"}
          </p>
          {doc.documentoDigital ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Documento digital: {doc.documentoDigital.nombre || doc.documentoDigital.codigo} ·{" "}
              {doc.documentoDigital.estado}
              {doc.documentoDigital.firmado ? " · firmado" : ""}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            texto={badge.texto}
            tono={badge.tono}
            icono={doc.estado === "VERIFICADO" ? CheckCircle2 : undefined}
          />
          {puede ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggle}
              aria-expanded={abierto}
              aria-controls={abierto ? idForm : undefined}
            >
              {abierto ? "Cerrar" : doc.estado === "PENDIENTE" ? "Verificar" : "Corregir"}
            </Button>
          ) : null}
        </div>
      </div>
      {puede && abierto ? (
        <div id={idForm} className="mt-4 flex flex-col gap-3 border-t pt-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`ver-estado-${doc.documentoRequeridoId}`}>
              Estado de la verificación
            </Label>
            <Select value={estado} onValueChange={(v) => setEstado(v as EstadoVerificacion)}>
              <SelectTrigger
                id={`ver-estado-${doc.documentoRequeridoId}`}
                className="w-full sm:w-64"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ESTADO_VERIFICACION) as EstadoVerificacion[]).map((e) => (
                  <SelectItem key={e} value={e}>
                    {ESTADO_VERIFICACION[e].texto}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`ver-obs-${doc.documentoRequeridoId}`}>Observaciones (opcional)</Label>
            <Textarea
              id={`ver-obs-${doc.documentoRequeridoId}`}
              value={observaciones}
              maxLength={2000}
              className="min-h-20"
              onChange={(e) => setObservaciones(e.target.value)}
            />
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
          <Button type="button" className="w-full sm:w-fit" onClick={guardar} disabled={pendiente}>
            {pendiente ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <CheckCircle2 aria-hidden />
            )}
            Guardar verificación
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/** Verificación documental: pendientes primero y cada documento se verifica en su propia fila plegable. */
export function SeccionVerificacionDocumental({ expedienteId }: { expedienteId: string }) {
  const { data: session } = useSession();
  const puede = tienePermiso(session?.user?.permisos, PERMISOS_POSTULACION.verificar);
  const [abierto, setAbierto] = useState<string | null>(null);
  const { data, error, isLoading, mutate } = useSWR(
    puede ? ["verificacion-documental", expedienteId] : null,
    async () => {
      const r = await verificacionDocumentalAction(expedienteId);
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
  );

  if (!puede) {
    return (
      <p className="rounded-xl border border-border/70 bg-card p-4 text-sm text-muted-foreground">
        Su perfil puede consultar los documentos del expediente; la verificación documental la
        realiza Captación con permiso de verificación.
      </p>
    );
  }
  if (isLoading) return <VistaCargando mensaje="Cargando la verificación documental…" />;
  if (error || !data) {
    return (
      <VistaError
        mensaje={error instanceof Error ? error.message : "No fue posible cargar la verificación."}
        onReintentar={() => void mutate()}
      />
    );
  }
  if (data.length === 0) {
    return (
      <VistaVacia
        titulo="Sin documentos requeridos"
        descripcion="El período del expediente no tiene documentos configurados para verificar."
      />
    );
  }

  const pendientes = data.filter((d) => d.estado === "PENDIENTE").length;
  const ordenados = [...data].sort(
    (a, b) => Number(a.estado !== "PENDIENTE") - Number(b.estado !== "PENDIENTE"),
  );
  return (
    <section className="flex flex-col gap-4" aria-label="Verificación documental">
      <div className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
        <h3 className="text-base font-semibold">Verificación documental</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.length} {data.length === 1 ? "documento" : "documentos"} · {pendientes} pendiente
          {pendientes === 1 ? "" : "s"}. Abra cada documento para marcarlo como verificado,
          rechazado o no aplica.
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {ordenados.map((d) => (
          <FilaVerificacion
            key={`${d.documentoRequeridoId}-${abierto === d.documentoRequeridoId ? "abierta" : "cerrada"}-${d.estado}`}
            expedienteId={expedienteId}
            doc={d}
            puede={puede}
            abierto={abierto === d.documentoRequeridoId}
            onToggle={() =>
              setAbierto((actual) =>
                actual === d.documentoRequeridoId ? null : d.documentoRequeridoId,
              )
            }
            onGuardado={() => void mutate()}
          />
        ))}
      </ul>
      <PanelExcepcionesDocumentales
        expedienteId={expedienteId}
        documentos={data}
        onCambio={() => void mutate()}
      />
    </section>
  );
}
