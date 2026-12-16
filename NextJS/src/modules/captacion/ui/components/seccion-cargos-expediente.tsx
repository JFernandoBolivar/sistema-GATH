"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import { Briefcase, Pencil, Plus, Repeat2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/components/select";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import {
  CATEGORIA_REQUISITO,
  ELEGIBILIDAD_POSTULACION,
  ETAPA_DOCUMENTO,
  OPERADORES,
  PRIORIDAD_POSTULACION,
  etiquetaCampoRequisito,
  textoOperadorRequisito,
  type CategoriaRequisito,
  type DatosDocumento,
  type DatosPostulacionCargo,
  type DatosPuesto,
  type DatosRequisito,
  type DetallePeriodo,
  type DocumentoRequerido,
  type Elegibilidad,
  type EtapaDocumento,
  type EvaluacionCargoDTO,
  type PostulacionCargo,
  type Puesto,
  type Requisito,
  type ResultadoRequisito,
} from "../../domain/periodo";
import {
  agregarPostulacionAction,
  asignarPeriodoExpedienteAction,
  detallePeriodoAction,
  editarPostulacionAction,
  evaluacionPostulacionAction,
  listarPeriodosAction,
  postulacionesExpedienteAction,
  reasignarPostulacionAction,
} from "../../infrastructure/actions/periodos-actions";

function DialogoAgregar({
  expedienteId, onCerrar, onGuardado,
}: {
  expedienteId: string; onCerrar: () => void; onGuardado: () => void;
}) {
  const [periodoId, setPeriodoId] = useState("");
  const [puestoId, setPuestoId] = useState("");
  const [prioridad, setPrioridad] = useState<"PRINCIPAL" | "ALTERNATIVA">("ALTERNATIVA");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { data: periodos } = useSWR("periodos-abiertos", async () => {
    const r = await listarPeriodosAction({ estado: "ABIERTO", limit: 100 });
    if (!r.ok) throw new Error(r.error);
    return r.data.results;
  });
  const { data: detalle } = useSWR(periodoId ? ["periodo-puestos", periodoId] : null, async () => {
    const r = await detallePeriodoAction(periodoId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  function guardar() {
    if (!puestoId) return setError("Elija el cargo.");
    const datos: DatosPostulacionCargo = { puestoId, prioridad };
    iniciar(async () => {
      const r = await agregarPostulacionAction(expedienteId, datos);
      if (!r.ok) return setError(r.error);
      toast.success("Cargo agregado a la postulación.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Agregar cargo a la postulación</DialogTitle>
          <DialogDescription>Solo se muestran los períodos abiertos. El cargo principal actualiza la propuesta del expediente.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Período *</Label>
            <Select value={periodoId} onValueChange={(v) => { setPeriodoId(v); setPuestoId(""); }}>
              <SelectTrigger><SelectValue placeholder="Elige el período" /></SelectTrigger>
              <SelectContent>
                {(periodos ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Cargo *</Label>
            <Select value={puestoId} onValueChange={setPuestoId} disabled={!periodoId}>
              <SelectTrigger><SelectValue placeholder={periodoId ? "Elige el cargo" : "Elige primero el período"} /></SelectTrigger>
              <SelectContent>
                {(detalle?.puestosDetalle ?? []).filter((p) => p.activo).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.titulo}{p.codigo ? ` · ${p.codigo}` : ""} · {p.plazas} plaza(s)</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Prioridad</Label>
            <Select value={prioridad} onValueChange={(v) => setPrioridad(v as "PRINCIPAL" | "ALTERNATIVA")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PRINCIPAL">Principal</SelectItem>
                <SelectItem value="ALTERNATIVA">Alternativa</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>{pendiente ? "Agregando…" : "Agregar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const RESULTADO_REQUISITO: Record<ResultadoRequisito, { texto: string; tono: "success" | "danger" | "warning" }> = {
  CUMPLE: { texto: "Cumple", tono: "success" },
  NO_CUMPLE: { texto: "No cumple", tono: "danger" },
  NO_EVALUABLE: { texto: "No evaluable", tono: "warning" },
};

function DialogoEvaluar({ postulacion, onCerrar, onGuardado }: { postulacion: PostulacionCargo; onCerrar: () => void; onGuardado: () => void }) {
  const [elegibilidad, setElegibilidad] = useState<Elegibilidad>(postulacion.elegibilidad);
  const [observaciones, setObservaciones] = useState(postulacion.observaciones);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { data: evaluacion, isLoading, error: errorEvaluacion } = useSWR<EvaluacionCargoDTO>(
    ["evaluacion-postulacion", postulacion.id],
    async () => {
      const r = await evaluacionPostulacionAction(postulacion.id);
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
  );

  function guardar() {
    iniciar(async () => {
      const r = await editarPostulacionAction(postulacion.id, { elegibilidad, observaciones });
      if (!r.ok) return setError(r.error);
      toast.success("Evaluación guardada.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Evaluar {postulacion.puestoTitulo}</DialogTitle>
          <DialogDescription>El semáforo orienta la decisión; no rechaza automáticamente. La elegibilidad final es suya.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {isLoading ? <p className="text-sm text-muted-foreground">Calculando semáforo…</p> : null}
          {errorEvaluacion ? <p className="rounded-md border border-warning/30 bg-card p-3 text-sm">No se pudo calcular el semáforo automático. Puede evaluar manualmente.</p> : null}
          {evaluacion ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Semáforo automático</Label>
                <StatusBadge
                  texto={RESULTADO_REQUISITO[evaluacion.resultadoSugerido].texto}
                  tono={RESULTADO_REQUISITO[evaluacion.resultadoSugerido].tono}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {evaluacion.resumen.cumple} cumple · {evaluacion.resumen.no_cumple} no cumple · {evaluacion.resumen.no_evaluable} no evaluable
              </p>
              {evaluacion.requisitos.length === 0 ? <p className="text-sm italic text-muted-foreground">Este cargo no tiene requisitos configurados.</p> : (
                <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
                  {evaluacion.requisitos.map((r) => {
                    const cat = CATEGORIA_REQUISITO[r.categoria];
                    const res = RESULTADO_REQUISITO[r.resultado];
                    return (
                      <li key={r.id} className="rounded-lg bg-muted/30 p-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge texto={cat.texto} tono={cat.tono} />
                            <span className="font-medium">{r.descripcion}</span>
                          </div>
                          <StatusBadge texto={res.texto} tono={res.tono} />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {etiquetaCampoRequisito(r.campo)} {textoOperadorRequisito(r.operador).toLowerCase()}
                          {r.valorEsperado ? ` ${r.valorEsperado}` : " (cualquier valor)"}
                          {r.valorEncontrado ? ` · encontrado: ${r.valorEncontrado}` : ""}
                        </p>
                        {r.detalle ? <p className="mt-1 text-xs text-warning">{r.detalle}</p> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label>Elegibilidad manual</Label>
            <Select value={elegibilidad} onValueChange={(v) => setElegibilidad(v as Elegibilidad)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(ELEGIBILIDAD_POSTULACION) as Elegibilidad[]).map((e) => (
                  <SelectItem key={e} value={e}>{ELEGIBILIDAD_POSTULACION[e].texto}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="eval-obs">Observaciones</Label>
            <Textarea id="eval-obs" value={observaciones} maxLength={2000} className="min-h-24" onChange={(e) => setObservaciones(e.target.value)} />
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button><Button type="button" onClick={guardar} disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar evaluación"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoReasignar({ postulacion, onCerrar, onGuardado }: { postulacion: PostulacionCargo; onCerrar: () => void; onGuardado: () => void }) {
  const [puestoId, setPuestoId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { data: detalle } = useSWR(["periodo-puestos", postulacion.periodoId], async () => {
    const r = await detallePeriodoAction(postulacion.periodoId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  function guardar() {
    if (!puestoId) return setError("Elija el cargo de destino.");
    if (!motivo.trim()) return setError("Indique el motivo.");
    iniciar(async () => {
      const r = await reasignarPostulacionAction(postulacion.id, { puestoId, motivo });
      if (!r.ok) return setError(r.error);
      toast.success("Cargo reasignado.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Reasignar a otro cargo</DialogTitle><DialogDescription>Solo cargos del mismo período. La postulación anterior queda en el historial.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Cargo de destino *</Label>
            <Select value={puestoId} onValueChange={setPuestoId}>
              <SelectTrigger><SelectValue placeholder="Elige el cargo" /></SelectTrigger>
              <SelectContent>
                {(detalle?.puestosDetalle ?? []).filter((p) => p.activo && p.id !== postulacion.puestoId).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.titulo}{p.codigo ? ` · ${p.codigo}` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reas-motivo">Motivo *</Label>
            <Textarea id="reas-motivo" value={motivo} maxLength={500} className="min-h-20" onChange={(e) => setMotivo(e.target.value)} />
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button><Button type="button" onClick={guardar} disabled={pendiente}>{pendiente ? "Reasignando…" : "Reasignar"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoAsignarPeriodo({ expedienteId, onCerrar, onGuardado }: { expedienteId: string; onCerrar: () => void; onGuardado: () => void }) {
  const [periodoId, setPeriodoId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { data: periodos } = useSWR("periodos-abiertos-asignar", async () => {
    const r = await listarPeriodosAction({ estado: "ABIERTO", limit: 100 });
    if (!r.ok) throw new Error(r.error);
    return r.data.results;
  });

  function guardar() {
    if (!periodoId) return setError("Elija el período.");
    iniciar(async () => {
      const r = await asignarPeriodoExpedienteAction(expedienteId, periodoId);
      if (!r.ok) return setError(r.error);
      toast.success("Período asignado. El postulante ya puede elegir su cargo si el período lo permite.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Asignar período al expediente</DialogTitle>
          <DialogDescription>
            Use esta opción cuando quiera que el postulante elija su cargo y todavía no tenga una postulación.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Período *</Label>
            <Select value={periodoId} onValueChange={setPeriodoId}>
              <SelectTrigger><SelectValue placeholder="Elige el período" /></SelectTrigger>
              <SelectContent>
                {(periodos ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>{pendiente ? "Asignando…" : "Asignar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SeccionCargosExpediente({ expedienteId }: { expedienteId: string }) {
  const { data: session } = useSession();
  const puede = tienePermiso(session?.user?.permisos, "postulacion.verificar");
  const [agregar, setAgregar] = useState(false);
  const [asignarPeriodo, setAsignarPeriodo] = useState(false);
  const [evaluar, setEvaluar] = useState<PostulacionCargo | null>(null);
  const [reasignar, setReasignar] = useState<PostulacionCargo | null>(null);
  const { data, error, isLoading, mutate } = useSWR(["postulaciones-expediente", expedienteId], async () => {
    const r = await postulacionesExpedienteAction(expedienteId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  if (isLoading) return <VistaCargando mensaje="Cargando cargos postulados…" />;
  if (error || !data) return <VistaError mensaje={error instanceof Error ? error.message : "No fue posible cargar los cargos."} onReintentar={() => void mutate()} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Cargos postulados</h3>
          <p className="text-sm text-muted-foreground">Cargo principal, alternativas y reasignaciones del expediente.</p>
        </div>
        {puede ? <Button type="button" onClick={() => setAgregar(true)}><Plus aria-hidden /> Agregar cargo</Button> : null}
        {puede && data.length === 0 ? <Button type="button" variant="outline" onClick={() => setAsignarPeriodo(true)}>Asignar período</Button> : null}
      </div>

      {data.length === 0 ? <VistaVacia titulo="Sin cargos postulados" descripcion="Agregue el cargo principal o una alternativa de un período abierto." /> : null}

      <ul className="grid gap-4 md:grid-cols-2">
        {data.map((p) => {
          const pri = PRIORIDAD_POSTULACION[p.prioridad];
          const eleg = ELEGIBILIDAD_POSTULACION[p.elegibilidad];
          const activa = p.estado === "ACTIVA";
          return (
            <li key={p.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"><Briefcase className="size-3.5" aria-hidden /> {p.periodoNombre}</p>
                  <h4 className="mt-1 break-words text-lg font-semibold">{p.puestoTitulo}</h4>
                  <p className="text-sm text-muted-foreground">{p.puestoCodigo || "Sin código"}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge texto={pri.texto} tono={pri.tono} />
                  {!activa ? <StatusBadge texto="Reasignada" tono="neutral" /> : null}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusBadge texto={eleg.texto} tono={eleg.tono} />
                <StatusBadge
                  texto={`Semáforo: ${RESULTADO_REQUISITO[p.resultadoSugerido].texto}`}
                  tono={RESULTADO_REQUISITO[p.resultadoSugerido].tono}
                />
                {p.motivo ? <span className="text-xs text-muted-foreground">Motivo: {p.motivo}</span> : null}
              </div>
              {p.observaciones ? <p className="mt-2 text-sm text-pretty text-muted-foreground">{p.observaciones}</p> : null}
              {activa && puede ? (
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEvaluar(p)}><Pencil aria-hidden /> Evaluar</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setReasignar(p)}><Repeat2 aria-hidden /> Reasignar</Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {agregar ? <DialogoAgregar expedienteId={expedienteId} onCerrar={() => setAgregar(false)} onGuardado={() => void mutate()} /> : null}
      {asignarPeriodo ? <DialogoAsignarPeriodo expedienteId={expedienteId} onCerrar={() => setAsignarPeriodo(false)} onGuardado={() => void mutate()} /> : null}
      {evaluar ? <DialogoEvaluar postulacion={evaluar} onCerrar={() => setEvaluar(null)} onGuardado={() => void mutate()} /> : null}
      {reasignar ? <DialogoReasignar postulacion={reasignar} onCerrar={() => setReasignar(null)} onGuardado={() => void mutate()} /> : null}
    </div>
  );
}
