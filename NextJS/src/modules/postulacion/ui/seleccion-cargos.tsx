"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import { Briefcase, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/components/select";
import type { CargosPostulanteDTO } from "../application/dtos/postulacion-dto";
import { guardarMisCargosAction, misCargosAction } from "../infrastructure/actions/postulacion-actions";

function claveSeleccion(data: CargosPostulanteDTO): string {
  const activas = data.postulaciones
    .filter((p) => p.estado === "ACTIVA")
    .map((p) => `${p.id}:${p.puestoId}:${p.prioridad}`)
    .join("|");
  return `${activas}#${data.puedeElegir ? 1 : 0}`;
}

/**
 * Selección de cargo del postulante (A4). Solo se muestra el selector si el período tiene
 * `permite_postulante_elegir`; si no, Captación asigna el cargo y aquí se muestra la selección actual.
 */
export function SeleccionCargos() {
  const { data, error, isLoading, mutate } = useSWR("mis-cargos-postulante", async () => {
    const r = await misCargosAction();
    if (!r.ok) throw new Error(r.mensaje);
    return r.datos;
  });

  if (isLoading) {
    return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> Cargando cargos…</p>;
  }
  if (error || !data) {
    return <p className="rounded-lg border border-danger/30 bg-card p-3 text-sm text-danger">No pudimos cargar los cargos. Recarga la página.</p>;
  }
  if (!data.periodo && !data.puedeElegir) {
    return <p className="rounded-lg border border-border/70 bg-muted/20 p-3 text-sm text-muted-foreground">{data.motivo}</p>;
  }

  return (
    <SeleccionCargosFormulario
      key={claveSeleccion(data)}
      data={data}
      onGuardado={() => { void mutate(); }}
    />
  );
}

function SeleccionCargosFormulario({
  data,
  onGuardado,
}: {
  data: CargosPostulanteDTO;
  onGuardado: () => void;
}) {
  const activas = data.postulaciones.filter((p) => p.estado === "ACTIVA");
  const alternativasActivas = activas.filter((p) => p.prioridad !== "PRINCIPAL");
  const [principal, setPrincipal] = useState(
    () => activas.find((p) => p.prioridad === "PRINCIPAL")?.puestoId ?? "",
  );
  const [alternativas, setAlternativas] = useState<string[]>(
    () => activas.filter((p) => p.prioridad !== "PRINCIPAL").map((p) => p.puestoId),
  );
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    setErrorGuardado(null);
    if (!principal) {
      setErrorGuardado("Elige el cargo principal.");
      return;
    }
    iniciar(async () => {
      const r = await guardarMisCargosAction(principal, alternativas);
      if (!r.ok) {
        setErrorGuardado(r.mensaje);
        return;
      }
      toast.success("Cargos guardados.");
      onGuardado();
    });
  }

  if (!data.puedeElegir) {
    return (
      <section className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5" aria-labelledby="cargos-titulo">
        <h2 id="cargos-titulo" className="flex items-center gap-2 text-base font-semibold">
          <Briefcase className="size-4 text-primary" aria-hidden /> Cargo al que postulas
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{data.motivo}</p>
        {activas.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {activas.map((p) => (
              <li key={p.id}>
                <StatusBadge
                  texto={`${p.puestoTitulo}${p.prioridad === "PRINCIPAL" ? " (principal)" : " (alternativa)"}`}
                  tono={p.prioridad === "PRINCIPAL" ? "success" : "info"}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5" aria-labelledby="cargos-titulo">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="cargos-titulo" className="flex items-center gap-2 text-base font-semibold">
            <Briefcase className="size-4 text-primary" aria-hidden /> Cargo al que postulas
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Elige el cargo principal{data.periodo?.permiteAlternativas ? " y, si quieres, alternativas" : ""}. Puedes cambiarlo mientras no envíes tus datos.
          </p>
        </div>
        {activas.length > 0 ? <StatusBadge texto="Selección guardada" tono="success" /> : null}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label>Cargo principal *</Label>
          <Select value={principal} onValueChange={(v) => { setPrincipal(v); setAlternativas((a) => a.filter((x) => x !== v)); }}>
            <SelectTrigger><SelectValue placeholder="Elige el cargo" /></SelectTrigger>
            <SelectContent>
              {data.puestos.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.titulo}{p.codigo ? ` · ${p.codigo}` : ""} · {p.plazas} plaza(s)</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {data.periodo?.permiteAlternativas && data.periodo.maxAlternativas > 0 ? (
        <fieldset className="mt-4 flex flex-col gap-2">
          <legend className="text-sm font-medium">
            Alternativas <span className="font-normal text-muted-foreground">(hasta {data.periodo.maxAlternativas})</span>
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {data.puestos.filter((p) => p.id !== principal).map((p) => {
              const marcada = alternativas.includes(p.id);
              const llena = alternativas.length >= (data.periodo?.maxAlternativas ?? 0);
              return (
                <label key={p.id} className="flex items-center gap-2 rounded-lg border p-3 text-sm">
                  <Checkbox
                    checked={marcada}
                    disabled={!marcada && llena}
                    onCheckedChange={(v) => setAlternativas((a) => (v === true ? [...a, p.id] : a.filter((x) => x !== p.id)))}
                  />
                  <span className="min-w-0"><span className="block truncate font-medium">{p.titulo}</span><span className="text-xs text-muted-foreground">{p.codigo || "Sin código"} · {p.plazas} plaza(s)</span></span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {alternativasActivas.length > 0 && !data.periodo?.permiteAlternativas ? (
        <p className="mt-3 text-sm text-muted-foreground">Este período no permite alternativas.</p>
      ) : null}

      {errorGuardado ? <p role="alert" className="mt-3 rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{errorGuardado}</p> : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">El cargo principal actualiza la propuesta de tu expediente.</p>
        <Button type="button" onClick={guardar} disabled={pendiente || !principal}>
          {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
          Guardar cargos
        </Button>
      </div>
    </section>
  );
}
