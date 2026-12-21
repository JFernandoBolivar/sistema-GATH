"use client";

/**
 * Excepción documental (A7): Captación solicita cubrir documentos obligatorios pendientes; Dirección General o
 * Administración autoriza. Solo cubre los documentos seleccionados y queda auditada.
 */
import { useState, useTransition } from "react";
import useSWR from "swr";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, ShieldCheck, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { limpiarTextoMotivo, validarTextoMotivo } from "@/shared/domain/validation/motivo";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import {
  ESTADO_EXCEPCION,
  type ExcepcionDocumental,
  type VerificacionDocumentoDTO,
} from "../../domain/periodo";
import {
  autorizarExcepcionAction,
  excepcionesDocumentalesAction,
  revocarExcepcionAction,
  solicitarExcepcionAction,
} from "../../infrastructure/actions/periodos-actions";

function FilaExcepcion({
  excepcion,
  documentos,
  puedeAutorizar,
  onCambio,
}: {
  excepcion: ExcepcionDocumental;
  documentos: VerificacionDocumentoDTO[];
  puedeAutorizar: boolean;
  onCambio: () => void;
}) {
  const [aprobacionJuridica, setAprobacionJuridica] = useState(excepcion.aprobacionJuridica);
  const [referenciaJuridica, setReferenciaJuridica] = useState(excepcion.referenciaJuridica);
  const [motivoRevocacion, setMotivoRevocacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const nombres = new Map(documentos.map((d) => [d.documentoRequeridoId, d.documentoNombre]));
  const legales = excepcion.documentos.some(
    (id) => documentos.find((d) => d.documentoRequeridoId === id)?.documentoRequiereJuridica,
  );
  const badge = ESTADO_EXCEPCION[excepcion.estado];

  function autorizar() {
    setError(null);
    iniciar(async () => {
      const r = await autorizarExcepcionAction(excepcion.id, {
        aprobacionJuridica,
        referenciaJuridica,
      });
      if (!r.ok) return setError(r.error);
      toast.success("Excepción autorizada.");
      onCambio();
    });
  }

  function revocar() {
    const errorMotivo = validarTextoMotivo(motivoRevocacion, { min: 1 });
    if (errorMotivo) {
      setError(errorMotivo);
      return;
    }
    setError(null);
    iniciar(async () => {
      const r = await revocarExcepcionAction(excepcion.id, motivoRevocacion.trim());
      if (!r.ok) return setError(r.error);
      toast.success("Excepción revocada.");
      onCambio();
    });
  }

  return (
    <li className="rounded-lg border border-border/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">
          {excepcion.autoridad} · {excepcion.referencia}
        </span>
        <StatusBadge texto={badge.texto} tono={badge.tono} />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{excepcion.motivo}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Cubre:{" "}
        {excepcion.documentos.map((id) => nombres.get(id) ?? id).join(", ") || "sin documentos"}
      </p>
      {excepcion.estado === "VIGENTE" ? (
        <p className="mt-1 text-xs text-muted-foreground">
          Autorizada por {excepcion.autorizadaPor || "—"}
          {excepcion.aprobacionJuridica
            ? ` · aprobación jurídica ${excepcion.referenciaJuridica}`
            : ""}
        </p>
      ) : null}

      {puedeAutorizar && excepcion.estado === "SOLICITADA" ? (
        <div className="mt-3 flex flex-col gap-2 border-t pt-3">
          {legales ? (
            <>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={aprobacionJuridica}
                  onCheckedChange={(v) => setAprobacionJuridica(v === true)}
                />
                Cuenta con aprobación jurídica (documento legal)
              </label>
              <Input
                value={referenciaJuridica}
                placeholder="Referencia del pronunciamiento jurídico"
                onChange={(e) => setReferenciaJuridica(e.target.value)}
              />
            </>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            size="sm"
            className="w-full sm:w-fit"
            onClick={autorizar}
            disabled={pendiente}
          >
            {pendiente ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <ShieldCheck aria-hidden />
            )}{" "}
            Autorizar excepción
          </Button>
        </div>
      ) : null}

      {puedeAutorizar && excepcion.estado === "VIGENTE" ? (
        <div className="mt-3 flex flex-col gap-2 border-t pt-3">
          <Label htmlFor={`rev-${excepcion.id}`}>Motivo de la revocación</Label>
          <Textarea
            id={`rev-${excepcion.id}`}
            value={motivoRevocacion}
            className="min-h-16"
            maxLength={500}
            onChange={(e) => setMotivoRevocacion(limpiarTextoMotivo(e.target.value))}
          />
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full sm:w-fit"
            onClick={revocar}
            disabled={pendiente || !motivoRevocacion.trim()}
          >
            {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : <XCircle aria-hidden />}{" "}
            Revocar excepción
          </Button>
        </div>
      ) : null}
    </li>
  );
}

export function PanelExcepcionesDocumentales({
  expedienteId,
  documentos,
  onCambio,
}: {
  expedienteId: string;
  documentos: VerificacionDocumentoDTO[];
  onCambio: () => void;
}) {
  const { data: session } = useSession();
  const puedeSolicitar = tienePermiso(
    session?.user?.permisos,
    "postulacion.solicitar_excepcion_documental",
  );
  const puedeAutorizar = tienePermiso(
    session?.user?.permisos,
    "postulacion.autorizar_excepcion_documental",
  );
  const { data, mutate } = useSWR(["excepciones-documentales", expedienteId], async () => {
    const r = await excepcionesDocumentalesAction(expedienteId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [motivo, setMotivo] = useState("");
  const [autoridad, setAutoridad] = useState("");
  const [referencia, setReferencia] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const pendientes = documentos.filter(
    (d) => d.documentoObligatorio && ["PENDIENTE", "RECHAZADO"].includes(d.estado),
  );
  const cubiertos = new Set(
    (data ?? [])
      .filter((e) => e.estado === "SOLICITADA" || e.estado === "VIGENTE")
      .flatMap((e) => e.documentos),
  );
  const disponibles = pendientes.filter((d) => !cubiertos.has(d.documentoRequeridoId));

  function alternar(id: string) {
    setSeleccionados((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function solicitar() {
    const errorMotivo = validarTextoMotivo(motivo, { min: 1 });
    if (errorMotivo) {
      setError(errorMotivo);
      return;
    }
    setError(null);
    iniciar(async () => {
      const r = await solicitarExcepcionAction(expedienteId, {
        motivo: motivo.trim(),
        autoridad,
        referencia,
        documentos: seleccionados,
      });
      if (!r.ok) return setError(r.error);
      toast.success("Excepción solicitada: pendiente de autorización.");
      setMotivo("");
      setAutoridad("");
      setReferencia("");
      setSeleccionados([]);
      await mutate();
      onCambio();
    });
  }

  const excepciones = data ?? [];
  if (!puedeSolicitar && !puedeAutorizar && excepciones.length === 0) return null;

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-sm"
      aria-label="Excepción documental"
    >
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <AlertTriangle className="size-4 text-warning" aria-hidden /> Excepción documental
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Para contratar con documentos obligatorios pendientes por una orden superior. Cubre solo
          los documentos seleccionados y queda auditada. Si alguno es legal, exige aprobación
          jurídica.
        </p>
      </div>

      {excepciones.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {excepciones.map((e) => (
            <FilaExcepcion
              key={e.id}
              excepcion={e}
              documentos={documentos}
              puedeAutorizar={puedeAutorizar}
              onCambio={() => {
                void mutate();
                onCambio();
              }}
            />
          ))}
        </ul>
      ) : null}

      {puedeSolicitar && disponibles.length > 0 ? (
        <div className="flex flex-col gap-3 border-t pt-3">
          <p className="text-sm font-medium">Documentos pendientes que puede cubrir</p>
          <ul className="flex flex-col gap-2">
            {disponibles.map((d) => (
              <li key={d.documentoRequeridoId}>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={seleccionados.includes(d.documentoRequeridoId)}
                    onCheckedChange={() => alternar(d.documentoRequeridoId)}
                  />
                  {d.documentoNombre}
                  {d.documentoRequiereJuridica ? (
                    <span className="text-xs text-warning">(legal)</span>
                  ) : null}
                </label>
              </li>
            ))}
          </ul>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              value={autoridad}
              placeholder="Autoridad que ordena (nombre y cargo)"
              onChange={(e) => setAutoridad(e.target.value)}
            />
            <Input
              value={referencia}
              placeholder="N.º de orden, memorando u oficio"
              onChange={(e) => setReferencia(e.target.value)}
            />
          </div>
          <Textarea
            value={motivo}
            placeholder="Motivo de la excepción"
            className="min-h-16"
            maxLength={500}
            onChange={(e) => setMotivo(limpiarTextoMotivo(e.target.value))}
          />
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            size="sm"
            className="w-full sm:w-fit"
            onClick={solicitar}
            disabled={
              pendiente ||
              seleccionados.length === 0 ||
              !motivo.trim() ||
              !autoridad.trim() ||
              !referencia.trim()
            }
          >
            {pendiente ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <AlertTriangle aria-hidden />
            )}{" "}
            Solicitar excepción
          </Button>
        </div>
      ) : null}
    </section>
  );
}
