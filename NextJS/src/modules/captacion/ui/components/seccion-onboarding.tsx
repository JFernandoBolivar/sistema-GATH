"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import {
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ListChecks,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/shared/ui/components/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { DialogoConfirmacion } from "@/shared/ui/components/dialogo-confirmacion";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { PERMISOS_POSTULACION } from "@/shared/lib/permisos-postulacion";
import {
  ESTADO_TAREA,
  type DatosTarea,
  type EstadoTarea,
  type TareaIncorporacionDTO,
} from "../../domain/periodo";
import {
  actualizarTareaOnboardingAction,
  checklistEstandarAction,
  crearTareaOnboardingAction,
  eliminarTareaOnboardingAction,
  tareasOnboardingAction,
} from "../../infrastructure/actions/periodos-actions";

function DialogoNuevaTarea({
  expedienteId,
  onCerrar,
  onGuardado,
}: {
  expedienteId: string;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosTarea>({
    titulo: "",
    descripcion: "",
    responsable: "",
    orden: 0,
    fechaLimite: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    if (!datos.titulo.trim()) return setError("Escriba el título de la tarea.");
    iniciar(async () => {
      const r = await crearTareaOnboardingAction(expedienteId, datos);
      if (!r.ok) return setError(r.error);
      toast.success("Tarea de incorporación agregada.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva tarea de incorporación</DialogTitle>
          <DialogDescription>
            Asigne un responsable y, si aplica, una fecha límite.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tar-titulo">Título *</Label>
            <Input
              id="tar-titulo"
              value={datos.titulo}
              onChange={(e) => setDatos((d) => ({ ...d, titulo: e.target.value }))}
              maxLength={200}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tar-desc">Descripción (opcional)</Label>
            <Textarea
              id="tar-desc"
              value={datos.descripcion}
              onChange={(e) => setDatos((d) => ({ ...d, descripcion: e.target.value }))}
              maxLength={2000}
              className="min-h-20"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tar-resp">Responsable (opcional)</Label>
              <Input
                id="tar-resp"
                value={datos.responsable}
                onChange={(e) => setDatos((d) => ({ ...d, responsable: e.target.value }))}
                maxLength={150}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tar-fecha">Fecha límite (opcional)</Label>
              <Input
                id="tar-fecha"
                type="date"
                value={datos.fechaLimite ?? ""}
                onChange={(e) => setDatos((d) => ({ ...d, fechaLimite: e.target.value || null }))}
              />
            </div>
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Agregar tarea"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FilaTarea({
  tarea,
  puede,
  onGuardado,
}: {
  tarea: TareaIncorporacionDTO;
  puede: boolean;
  onGuardado: () => void;
}) {
  const [editando, setEditando] = useState(false);
  const [estado, setEstado] = useState<EstadoTarea>(tarea.estado);
  const [evidencia, setEvidencia] = useState(tarea.evidencia);
  const [error, setError] = useState<string | null>(null);
  const [confirmaEliminar, setConfirmaEliminar] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const badge = ESTADO_TAREA[tarea.estado];

  function abrirEdicion() {
    setEstado(tarea.estado);
    setEvidencia(tarea.evidencia);
    setError(null);
    setEditando(true);
  }

  function guardar() {
    iniciar(async () => {
      const r = await actualizarTareaOnboardingAction(tarea.id, { estado, evidencia });
      if (!r.ok) return setError(r.error);
      toast.success("Tarea actualizada.");
      setEditando(false);
      onGuardado();
    });
  }

  function eliminar() {
    iniciar(async () => {
      const r = await eliminarTareaOnboardingAction(tarea.id);
      if (!r.ok) return setError(r.error);
      toast.success("Tarea eliminada.");
      setConfirmaEliminar(false);
      onGuardado();
    });
  }

  return (
    <li className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <ClipboardCheck className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="break-words">{tarea.titulo}</span>
          </h3>
          {tarea.descripcion ? (
            <p className="mt-1 text-sm text-muted-foreground text-pretty">{tarea.descripcion}</p>
          ) : null}
          <p className="mt-1 text-xs text-muted-foreground">
            {tarea.responsable ? `Responsable: ${tarea.responsable}` : "Sin responsable"}
            {tarea.fechaLimite ? ` · Límite: ${tarea.fechaLimite}` : ""}
            {tarea.evidencia ? ` · Evidencia: ${tarea.evidencia}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            texto={badge.texto}
            tono={badge.tono}
            icono={tarea.estado === "COMPLETADA" ? CheckCircle2 : undefined}
          />
          {puede ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => (editando ? setEditando(false) : abrirEdicion())}
            >
              {editando ? "Cerrar" : "Editar"}
            </Button>
          ) : null}
        </div>
      </div>
      {puede && editando ? (
        <div className="mt-4 flex flex-col gap-3 border-t pt-4">
          <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`tar-estado-${tarea.id}`}>Estado</Label>
              <Select value={estado} onValueChange={(v) => setEstado(v as EstadoTarea)}>
                <SelectTrigger id={`tar-estado-${tarea.id}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(ESTADO_TAREA) as EstadoTarea[]).map((e) => (
                    <SelectItem key={e} value={e}>
                      {ESTADO_TAREA[e].texto}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`tar-ev-${tarea.id}`}>Evidencia o nota (opcional)</Label>
              <Input
                id={`tar-ev-${tarea.id}`}
                value={evidencia}
                onChange={(e) => setEvidencia(e.target.value)}
                maxLength={2000}
                placeholder="Enlace, número de acta o nota"
              />
            </div>
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={guardar} disabled={pendiente}>
              {pendiente ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <CheckCircle2 aria-hidden />
              )}{" "}
              Guardar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive"
              onClick={() => setConfirmaEliminar(true)}
              disabled={pendiente}
            >
              <Trash2 aria-hidden /> Eliminar
            </Button>
          </div>
        </div>
      ) : null}
      <DialogoConfirmacion
        abierto={confirmaEliminar}
        titulo="Eliminar la tarea de incorporación"
        descripcion={`Se eliminará «${tarea.titulo}» del checklist del expediente. Esta acción no se puede deshacer.`}
        etiquetaConfirmar="Eliminar tarea"
        peligro
        pendiente={pendiente}
        error={error}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmaEliminar(false)}
      />
    </li>
  );
}

/** Incorporación del expediente: checklist de tareas con progreso, pendientes primero y completadas plegadas. */
export function SeccionOnboarding({ expedienteId }: { expedienteId: string }) {
  const { data: session } = useSession();
  const puede = tienePermiso(session?.user?.permisos, PERMISOS_POSTULACION.verificar);
  const [nueva, setNueva] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const { data, error, isLoading, mutate } = useSWR(
    puede ? ["onboarding-expediente", expedienteId] : null,
    async () => {
      const r = await tareasOnboardingAction(expedienteId);
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
  );

  function crearChecklist() {
    iniciar(async () => {
      const r = await checklistEstandarAction(expedienteId);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Checklist estándar creado.");
      void mutate();
    });
  }

  if (!puede) {
    return (
      <p className="rounded-xl border border-border/70 bg-card p-4 text-sm text-muted-foreground">
        Su perfil puede consultar el expediente; las tareas de incorporación las gestiona Captación
        con permiso de verificación.
      </p>
    );
  }
  if (isLoading) return <VistaCargando mensaje="Cargando las tareas de incorporación…" />;
  if (error || !data) {
    return (
      <VistaError
        mensaje={
          error instanceof Error
            ? error.message
            : "No fue posible cargar las tareas de incorporación."
        }
        onReintentar={() => void mutate()}
      />
    );
  }

  const completadas = data.filter((t) => t.estado === "COMPLETADA");
  const pendientes = data.filter((t) => t.estado !== "COMPLETADA");
  const porcentaje = data.length > 0 ? Math.round((completadas.length / data.length) * 100) : 0;

  return (
    <section className="flex flex-col gap-4" aria-label="Incorporación del expediente">
      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <ListChecks className="size-4 text-primary" aria-hidden /> Tareas de incorporación
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {completadas.length} de {data.length} completadas.
              {pendientes.length > 0
                ? ` Quedan ${pendientes.length} pendiente${pendientes.length === 1 ? "" : "s"}.`
                : " Todo listo."}
            </p>
          </div>
          {puede ? (
            <div className="flex flex-wrap gap-2">
              {data.length === 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={crearChecklist}
                  disabled={pendiente}
                >
                  Crear checklist estándar
                </Button>
              ) : null}
              <Button type="button" onClick={() => setNueva(true)}>
                <Plus aria-hidden /> Nueva tarea
              </Button>
            </div>
          ) : null}
        </div>
        {data.length > 0 ? (
          <div className="flex items-center gap-3">
            <Progress
              value={porcentaje}
              className="h-2 flex-1"
              aria-label={`Progreso de incorporación: ${porcentaje}%`}
            />
            <span className="text-xs font-semibold tabular-nums text-muted-foreground">
              {porcentaje}%
            </span>
          </div>
        ) : null}
      </div>

      {data.length === 0 ? (
        <VistaVacia
          titulo="Sin tareas de incorporación"
          descripcion="Cree el checklist estándar o agregue una tarea manualmente para dar seguimiento a la incorporación."
        />
      ) : (
        <>
          {pendientes.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {pendientes.map((t) => (
                <FilaTarea key={t.id} tarea={t} puede={puede} onGuardado={() => void mutate()} />
              ))}
            </ul>
          ) : null}
          {completadas.length > 0 ? (
            <details
              className="rounded-xl border border-border/70 bg-card/60 p-3"
              open={pendientes.length === 0}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-1 py-1 text-sm font-semibold">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-success" aria-hidden />
                  Tareas completadas ({completadas.length})
                </span>
                <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
              </summary>
              <ul className="mt-3 flex flex-col gap-3">
                {completadas.map((t) => (
                  <FilaTarea key={t.id} tarea={t} puede={puede} onGuardado={() => void mutate()} />
                ))}
              </ul>
            </details>
          ) : null}
        </>
      )}
      {nueva ? (
        <DialogoNuevaTarea
          expedienteId={expedienteId}
          onCerrar={() => setNueva(false)}
          onGuardado={() => void mutate()}
        />
      ) : null}
    </section>
  );
}
