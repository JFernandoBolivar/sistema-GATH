"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import { CheckCircle2, ClipboardCheck, ListChecks, Loader2, Plus, Trash2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/components/select";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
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

function DialogoNuevaTarea({ expedienteId, onCerrar, onGuardado }: { expedienteId: string; onCerrar: () => void; onGuardado: () => void }) {
  const [datos, setDatos] = useState<DatosTarea>({ titulo: "", descripcion: "", responsable: "", orden: 0, fechaLimite: null });
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    if (!datos.titulo.trim()) return setError("Escriba el título de la tarea.");
    iniciar(async () => {
      const r = await crearTareaOnboardingAction(expedienteId, datos);
      if (!r.ok) return setError(r.error);
      toast.success("Tarea agregada.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Nueva tarea de incorporación</DialogTitle><DialogDescription>Asigne un responsable y, si aplica, una fecha límite.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5"><Label htmlFor="tar-titulo">Título *</Label><Input id="tar-titulo" value={datos.titulo} onChange={(e) => setDatos((d) => ({ ...d, titulo: e.target.value }))} maxLength={200} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="tar-desc">Descripción</Label><Textarea id="tar-desc" value={datos.descripcion} onChange={(e) => setDatos((d) => ({ ...d, descripcion: e.target.value }))} maxLength={2000} className="min-h-20" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="tar-resp">Responsable</Label><Input id="tar-resp" value={datos.responsable} onChange={(e) => setDatos((d) => ({ ...d, responsable: e.target.value }))} maxLength={150} /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="tar-fecha">Fecha límite</Label><Input id="tar-fecha" type="date" value={datos.fechaLimite ?? ""} onChange={(e) => setDatos((d) => ({ ...d, fechaLimite: e.target.value || null }))} /></div>
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button><Button type="button" onClick={guardar} disabled={pendiente}>{pendiente ? "Guardando…" : "Agregar"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FilaTarea({ tarea, puede, onGuardado }: { tarea: TareaIncorporacionDTO; puede: boolean; onGuardado: () => void }) {
  const [estado, setEstado] = useState<EstadoTarea>(tarea.estado);
  const [evidencia, setEvidencia] = useState(tarea.evidencia);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const badge = ESTADO_TAREA[tarea.estado];

  function guardar() {
    iniciar(async () => {
      const r = await actualizarTareaOnboardingAction(tarea.id, { estado, evidencia });
      if (!r.ok) return setError(r.error);
      toast.success("Tarea actualizada.");
      onGuardado();
    });
  }

  function eliminar() {
    iniciar(async () => {
      const r = await eliminarTareaOnboardingAction(tarea.id);
      if (!r.ok) return setError(r.error);
      toast.success("Tarea eliminada.");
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
          {tarea.descripcion ? <p className="mt-1 text-sm text-muted-foreground text-pretty">{tarea.descripcion}</p> : null}
          <p className="mt-1 text-xs text-muted-foreground">
            {tarea.responsable ? `Responsable: ${tarea.responsable}` : "Sin responsable"}
            {tarea.fechaLimite ? ` · Límite: ${tarea.fechaLimite}` : ""}
          </p>
        </div>
        <StatusBadge texto={badge.texto} tono={badge.tono} icono={tarea.estado === "COMPLETADA" ? CheckCircle2 : undefined} />
      </div>
      {puede ? (
        <div className="mt-4 flex flex-col gap-3 border-t pt-3">
          <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="flex flex-col gap-1.5">
              <Label>Estado</Label>
              <Select value={estado} onValueChange={(v) => setEstado(v as EstadoTarea)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ESTADO_TAREA) as EstadoTarea[]).map((e) => <SelectItem key={e} value={e}>{ESTADO_TAREA[e].texto}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`tar-ev-${tarea.id}`}>Evidencia o nota</Label>
              <Input id={`tar-ev-${tarea.id}`} value={evidencia} onChange={(e) => setEvidencia(e.target.value)} maxLength={2000} placeholder="Enlace, número de acta o nota" />
            </div>
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={guardar} disabled={pendiente}>{pendiente ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCircle2 aria-hidden />} Guardar</Button>
            <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={eliminar} disabled={pendiente}><Trash2 aria-hidden /> Eliminar</Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** Onboarding del expediente (A7): checklist de tareas de incorporación. */
export function SeccionOnboarding({ expedienteId }: { expedienteId: string }) {
  const { data: session } = useSession();
  const puede = tienePermiso(session?.user?.permisos, "postulacion.verificar");
  const [nueva, setNueva] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const { data, error, isLoading, mutate } = useSWR(["onboarding-expediente", expedienteId], async () => {
    const r = await tareasOnboardingAction(expedienteId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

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

  if (isLoading) return <VistaCargando mensaje="Cargando el onboarding…" />;
  if (error || !data) return <VistaError mensaje={error instanceof Error ? error.message : "No fue posible cargar el onboarding."} onReintentar={() => void mutate()} />;

  const completadas = data.filter((t) => t.estado === "COMPLETADA").length;
  return (
    <section className="flex flex-col gap-4" aria-label="Onboarding del expediente">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold"><ListChecks className="size-4 text-primary" aria-hidden /> Tareas de incorporación</h2>
          <p className="mt-1 text-sm text-muted-foreground">{completadas} de {data.length} completadas.</p>
        </div>
        {puede ? (
          <div className="flex flex-wrap gap-2">
            {data.length === 0 ? <Button type="button" variant="outline" onClick={crearChecklist} disabled={pendiente}>Crear checklist estándar</Button> : null}
            <Button type="button" onClick={() => setNueva(true)}><Plus aria-hidden /> Nueva tarea</Button>
          </div>
        ) : null}
      </div>
      {data.length === 0 ? <VistaVacia titulo="Sin tareas" descripcion="Cree el checklist estándar o agregue una tarea manualmente." /> : (
        <ul className="flex flex-col gap-3">
          {data.map((t) => <FilaTarea key={t.id} tarea={t} puede={puede} onGuardado={() => void mutate()} />)}
        </ul>
      )}
      {nueva ? <DialogoNuevaTarea expedienteId={expedienteId} onCerrar={() => setNueva(false)} onGuardado={() => void mutate()} /> : null}
    </section>
  );
}
