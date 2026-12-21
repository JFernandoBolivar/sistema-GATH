"use client";

import { useMemo, useState, useTransition } from "react";
import useSWR from "swr";
import { Briefcase, Pencil, Plus, Repeat2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/shared/ui/components/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { limpiarTextoMotivo, validarTextoMotivo } from "@/shared/domain/validation/motivo";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import {
  CATEGORIA_REQUISITO,
  ELEGIBILIDAD_POSTULACION,
  PRIORIDAD_POSTULACION,
  etiquetaCampoRequisito,
  textoOperadorRequisito,
  type DatosPostulacionCargo,
  type Elegibilidad,
  type EvaluacionCargoDTO,
  type PostulacionCargo,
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
  expedienteId,
  hayPrincipal,
  onCerrar,
  onGuardado,
}: {
  expedienteId: string;
  hayPrincipal: boolean;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [periodoId, setPeriodoId] = useState("");
  const [puestoId, setPuestoId] = useState("");
  const [prioridad, setPrioridad] = useState<"PRINCIPAL" | "ALTERNATIVA">(
    hayPrincipal ? "ALTERNATIVA" : "PRINCIPAL",
  );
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

  const opcionesPeriodo = useMemo(
    () => (periodos ?? []).map((p) => ({ value: p.id, label: p.nombre })),
    [periodos],
  );
  const opcionesPuesto = useMemo(
    () =>
      (detalle?.puestosDetalle ?? [])
        .filter((p) => p.activo)
        .map((p) => ({
          value: p.id,
          label: [p.titulo, p.codigo || "", `${p.plazas} ${p.plazas === 1 ? "plaza" : "plazas"}`]
            .filter(Boolean)
            .join(" · "),
        })),
    [detalle],
  );

  function guardar() {
    if (!periodoId) return setError("Elija el período.");
    if (!puestoId) return setError("Elija el cargo.");
    const datos: DatosPostulacionCargo = { puestoId, prioridad };
    iniciar(async () => {
      const r = await agregarPostulacionAction(expedienteId, datos);
      if (!r.ok) return setError(r.error);
      toast.success("Cargo agregado al expediente.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[92dvh] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Agregar cargo</DialogTitle>
          <DialogDescription>
            Elija el período, el cargo convocado y su prioridad. El cargo principal actualiza la
            propuesta del expediente; si no hay principal, se sugiere Principal.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ag-cargo-periodo">Período *</Label>
            <Combobox
              id="ag-cargo-periodo"
              options={opcionesPeriodo}
              value={periodoId}
              onChange={(v) => {
                setPeriodoId(v);
                setPuestoId("");
              }}
              placeholder="Seleccione el período"
              searchPlaceholder="Buscar período…"
              emptyText={
                periodos && periodos.length === 0 ? "No hay períodos abiertos." : "Sin resultados."
              }
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ag-cargo-puesto">Cargo convocado *</Label>
            <Combobox
              id="ag-cargo-puesto"
              options={opcionesPuesto}
              value={puestoId}
              onChange={setPuestoId}
              disabled={!periodoId}
              placeholder={periodoId ? "Seleccione el cargo" : "Elija primero el período"}
              searchPlaceholder="Buscar cargo…"
              emptyText="Este período no tiene cargos activos."
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ag-cargo-prioridad">Prioridad</Label>
            <Select
              value={prioridad}
              onValueChange={(v) => setPrioridad(v as "PRINCIPAL" | "ALTERNATIVA")}
            >
              <SelectTrigger id="ag-cargo-prioridad">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PRINCIPAL">Principal</SelectItem>
                <SelectItem value="ALTERNATIVA">Alternativa</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {hayPrincipal
                ? "Este expediente ya tiene un cargo principal; agregue una alternativa si el período lo permite."
                : "Se propone Principal porque el expediente aún no tiene uno."}
            </p>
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
            {pendiente ? "Agregando…" : "Agregar cargo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const RESULTADO_REQUISITO: Record<
  ResultadoRequisito,
  { texto: string; tono: "success" | "danger" | "warning" }
> = {
  CUMPLE: { texto: "Cumple", tono: "success" },
  NO_CUMPLE: { texto: "No cumple", tono: "danger" },
  NO_EVALUABLE: { texto: "No evaluable", tono: "warning" },
};

function DialogoEvaluar({
  postulacion,
  onCerrar,
  onGuardado,
}: {
  postulacion: PostulacionCargo;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [elegibilidad, setElegibilidad] = useState<Elegibilidad>(postulacion.elegibilidad);
  const [observaciones, setObservaciones] = useState(postulacion.observaciones);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const {
    data: evaluacion,
    isLoading,
    error: errorEvaluacion,
  } = useSWR<EvaluacionCargoDTO>(["evaluacion-postulacion", postulacion.id], async () => {
    const r = await evaluacionPostulacionAction(postulacion.id);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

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
      <DialogContent className="max-h-[92dvh] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Evaluar {postulacion.puestoTitulo}</DialogTitle>
          <DialogDescription>
            El resultado automático orienta la decisión, pero no rechaza por sí solo. La evaluación
            manual que registre aquí es la que prevalece.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              Calculando el resultado de los requisitos…
            </p>
          ) : null}
          {errorEvaluacion ? (
            <p className="rounded-md border border-warning/30 bg-card p-3 text-sm">
              No se pudo calcular el resultado automático. Puede evaluar manualmente.
            </p>
          ) : null}
          {evaluacion ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Resultado automático de requisitos</Label>
                <StatusBadge
                  texto={RESULTADO_REQUISITO[evaluacion.resultadoSugerido].texto}
                  tono={RESULTADO_REQUISITO[evaluacion.resultadoSugerido].tono}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {evaluacion.resumen.cumple} cumple · {evaluacion.resumen.no_cumple} no cumple ·{" "}
                {evaluacion.resumen.no_evaluable} no evaluable
              </p>
              {evaluacion.requisitos.length === 0 ? (
                <p className="text-sm italic text-muted-foreground">
                  Este cargo no tiene requisitos configurados: todas las postulaciones quedan como
                  «No evaluable».
                </p>
              ) : (
                <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
                  {evaluacion.requisitos.map((r) => {
                    const cat = CATEGORIA_REQUISITO[r.categoria];
                    const res = RESULTADO_REQUISITO[r.resultado];
                    return (
                      <li
                        key={r.id}
                        className="rounded-lg border border-border/60 bg-muted/20 p-3 text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge texto={cat.texto} tono={cat.tono} />
                            <span className="font-medium">{r.descripcion}</span>
                          </div>
                          <StatusBadge texto={res.texto} tono={res.tono} />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {etiquetaCampoRequisito(r.campo)}{" "}
                          {textoOperadorRequisito(r.operador).toLowerCase()}
                          {r.valorEsperado ? ` ${r.valorEsperado}` : " (cualquier valor)"}
                          {r.valorEncontrado ? ` · encontrado: ${r.valorEncontrado}` : ""}
                        </p>
                        {r.detalle ? (
                          <p className="mt-1 text-xs text-warning">{r.detalle}</p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="eval-elegibilidad">Evaluación manual</Label>
            <Select value={elegibilidad} onValueChange={(v) => setElegibilidad(v as Elegibilidad)}>
              <SelectTrigger id="eval-elegibilidad">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ELEGIBILIDAD_POSTULACION) as Elegibilidad[]).map((e) => (
                  <SelectItem key={e} value={e}>
                    {ELEGIBILIDAD_POSTULACION[e].texto}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Indique si el postulante cumple para este cargo. Esta decisión prevalece sobre el
              resultado automático.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="eval-obs">Observaciones</Label>
            <Textarea
              id="eval-obs"
              value={observaciones}
              maxLength={2000}
              className="min-h-24"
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
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar evaluación"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoReasignar({
  postulacion,
  onCerrar,
  onGuardado,
}: {
  postulacion: PostulacionCargo;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [puestoId, setPuestoId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { data: detalle } = useSWR(["periodo-puestos", postulacion.periodoId], async () => {
    const r = await detallePeriodoAction(postulacion.periodoId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });
  const opciones = useMemo(
    () =>
      (detalle?.puestosDetalle ?? [])
        .filter((p) => p.activo && p.id !== postulacion.puestoId)
        .map((p) => ({ value: p.id, label: p.titulo + (p.codigo ? ` · ${p.codigo}` : "") })),
    [detalle, postulacion.puestoId],
  );

  function guardar() {
    if (!puestoId) return setError("Elija el cargo de destino.");
    const errorMotivo = validarTextoMotivo(motivo, { min: 1 });
    if (errorMotivo) return setError(errorMotivo);
    iniciar(async () => {
      const r = await reasignarPostulacionAction(postulacion.id, {
        puestoId,
        motivo: motivo.trim(),
      });
      if (!r.ok) return setError(r.error);
      toast.success("Cargo reasignado.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[92dvh] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Reasignar a otro cargo</DialogTitle>
          <DialogDescription>
            Solo cargos del mismo período. La postulación anterior queda registrada en el historial.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reas-cargo">Cargo de destino *</Label>
            <Combobox
              id="reas-cargo"
              options={opciones}
              value={puestoId}
              onChange={setPuestoId}
              placeholder="Seleccione el cargo"
              searchPlaceholder="Buscar cargo…"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reas-motivo">Motivo *</Label>
            <Textarea
              id="reas-motivo"
              value={motivo}
              maxLength={500}
              className="min-h-20"
              onChange={(e) => setMotivo(limpiarTextoMotivo(e.target.value))}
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
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>
            {pendiente ? "Reasignando…" : "Reasignar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoAsignarPeriodo({
  expedienteId,
  onCerrar,
  onGuardado,
}: {
  expedienteId: string;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [periodoId, setPeriodoId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { data: periodos } = useSWR("periodos-abiertos-asignar", async () => {
    const r = await listarPeriodosAction({ estado: "ABIERTO", limit: 100 });
    if (!r.ok) throw new Error(r.error);
    return r.data.results;
  });
  const opciones = useMemo(
    () => (periodos ?? []).map((p) => ({ value: p.id, label: p.nombre })),
    [periodos],
  );

  function guardar() {
    if (!periodoId) return setError("Elija el período.");
    iniciar(async () => {
      const r = await asignarPeriodoExpedienteAction(expedienteId, periodoId);
      if (!r.ok) return setError(r.error);
      toast.success(
        "Período asignado. El postulante ya puede elegir su cargo si el período lo permite.",
      );
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Asignar período para que el postulante elija</DialogTitle>
          <DialogDescription>
            Use esta opción cuando quiera que el postulante elija su cargo y todavía no tenga una
            postulación.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="asig-periodo">Período *</Label>
            <Combobox
              id="asig-periodo"
              options={opciones}
              value={periodoId}
              onChange={setPeriodoId}
              placeholder="Seleccione el período"
              searchPlaceholder="Buscar período…"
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
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>
            {pendiente ? "Asignando…" : "Asignar período"}
          </Button>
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
  const { data, error, isLoading, mutate } = useSWR(
    ["postulaciones-expediente", expedienteId],
    async () => {
      const r = await postulacionesExpedienteAction(expedienteId);
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
  );

  if (isLoading) return <VistaCargando mensaje="Cargando cargos postulados…" />;
  if (error || !data) {
    return (
      <VistaError
        mensaje={error instanceof Error ? error.message : "No fue posible cargar los cargos."}
        onReintentar={() => void mutate()}
      />
    );
  }

  const hayPrincipal = data.some((p) => p.estado === "ACTIVA" && p.prioridad === "PRINCIPAL");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Cargos y propuesta</h3>
          <p className="text-sm text-muted-foreground">
            Cargo principal, alternativas y reasignaciones. El cargo principal define la propuesta
            de cargo y oficina del expediente.
          </p>
        </div>
        {puede ? (
          <Button type="button" onClick={() => setAgregar(true)}>
            <Plus aria-hidden /> Agregar cargo
          </Button>
        ) : null}
      </div>

      {data.length === 0 ? (
        <VistaVacia
          titulo="Sin cargos postulados"
          descripcion="Agregue el cargo principal o una alternativa de un período abierto. También puede asignar un período para que el postulante elija su cargo."
          accion={
            puede ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" onClick={() => setAgregar(true)}>
                  <Plus aria-hidden /> Agregar cargo
                </Button>
                <Button type="button" variant="outline" onClick={() => setAsignarPeriodo(true)}>
                  Asignar período para que el postulante elija
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : null}

      <ul className="grid gap-4 md:grid-cols-2">
        {data.map((p) => {
          const pri = PRIORIDAD_POSTULACION[p.prioridad];
          const eleg = ELEGIBILIDAD_POSTULACION[p.elegibilidad];
          const activa = p.estado === "ACTIVA";
          return (
            <li key={p.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Briefcase className="size-3.5" aria-hidden /> {p.periodoNombre}
                  </p>
                  <h4 className="mt-1 break-words text-lg font-semibold">{p.puestoTitulo}</h4>
                  {p.puestoCodigo ? (
                    <p className="font-mono text-xs text-muted-foreground">{p.puestoCodigo}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge texto={pri.texto} tono={pri.tono} />
                  {!activa ? <StatusBadge texto="Reasignada" tono="neutral" /> : null}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusBadge texto={`Evaluación manual: ${eleg.texto}`} tono={eleg.tono} />
                <StatusBadge
                  texto={`Resultado automático: ${RESULTADO_REQUISITO[p.resultadoSugerido].texto}`}
                  tono={RESULTADO_REQUISITO[p.resultadoSugerido].tono}
                />
                {p.motivo ? (
                  <span className="text-xs text-muted-foreground">Motivo: {p.motivo}</span>
                ) : null}
              </div>
              {p.observaciones ? (
                <p className="mt-2 text-sm text-pretty text-muted-foreground">{p.observaciones}</p>
              ) : null}
              {activa && puede ? (
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEvaluar(p)}>
                    <Pencil aria-hidden /> Evaluar
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setReasignar(p)}>
                    <Repeat2 aria-hidden /> Reasignar
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {puede && data.length > 0 ? (
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAsignarPeriodo(true)}>
            Asignar período para que el postulante elija
          </Button>
        </div>
      ) : null}

      {agregar ? (
        <DialogoAgregar
          expedienteId={expedienteId}
          hayPrincipal={hayPrincipal}
          onCerrar={() => setAgregar(false)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {asignarPeriodo ? (
        <DialogoAsignarPeriodo
          expedienteId={expedienteId}
          onCerrar={() => setAsignarPeriodo(false)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {evaluar ? (
        <DialogoEvaluar
          postulacion={evaluar}
          onCerrar={() => setEvaluar(null)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {reasignar ? (
        <DialogoReasignar
          postulacion={reasignar}
          onCerrar={() => setReasignar(null)}
          onGuardado={() => void mutate()}
        />
      ) : null}
    </div>
  );
}
