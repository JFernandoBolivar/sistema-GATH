"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { CalendarPlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Label } from "@/shared/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { CampoFechaHora } from "@/shared/ui/components/campo-fecha-hora";
import { Textarea } from "@/shared/ui/components/textarea";
import { limpiarTextoMotivo, validarTextoMotivo } from "@/shared/domain/validation/motivo";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import type { ProcesoDTO, ProrrogaProcesoDTO } from "../../../application/dtos/proceso-dto";
import {
  extenderProrrogaProcesoAction,
  listarProrrogasProcesoAction,
  prorrogarProcesoAction,
  prorrogarProcesoLoteAction,
} from "../../../infrastructure/actions/procesos-actions";
import { aInputLocal, desdeInputLocal, formatearFecha } from "./formato";
import { SelectorParticipantes } from "./selector-participantes";

const TONO = { VIGENTE: "success", REEMPLAZADA: "neutral", VENCIDA: "warning" } as const;

export function DialogoProrrogas({
  proceso,
  onCerrar,
  onCambio,
}: {
  proceso: ProcesoDTO;
  onCerrar: () => void;
  onCambio: () => void;
}) {
  const [pendiente, iniciar] = useTransition();
  const [fecha, setFecha] = useState(aInputLocal(proceso.prorrogas.hasta) || "");
  const [motivo, setMotivo] = useState("");
  const [modo, setModo] = useState<"general" | "trabajadores">("general");
  const [seleccionadas, setSeleccionadas] = useState<string[]>([]);
  const [extendiendo, setExtendiendo] = useState<ProrrogaProcesoDTO | null>(null);
  const [fechaExtension, setFechaExtension] = useState("");
  const [motivoExtension, setMotivoExtension] = useState("");

  const { data, error, isLoading, mutate } = useSWR(
    ["prorrogas-proceso", proceso.id],
    async () => {
      const res = await listarProrrogasProcesoAction(proceso.id);
      if (!res.ok) throw new Error(res.mensaje);
      return res.datos;
    },
    { keepPreviousData: true },
  );

  function conceder() {
    const errorMotivo = validarTextoMotivo(motivo, { min: 1 });
    if (!fecha || errorMotivo) {
      toast.error(!fecha ? "Indique la nueva fecha límite." : errorMotivo!);
      return;
    }
    if (modo === "trabajadores" && seleccionadas.length === 0) {
      toast.error("Seleccione al menos un trabajador o elija «Todo el proceso».");
      return;
    }
    iniciar(async () => {
      const cuerpo = {
        nueva_fecha_limite: desdeInputLocal(fecha),
        motivo: motivo.trim(),
      };
      const res =
        modo === "general"
          ? await prorrogarProcesoAction(proceso.id, cuerpo)
          : await prorrogarProcesoLoteAction(proceso.id, { ...cuerpo, cedulas: seleccionadas });
      if (!res.ok) {
        toast.error(res.mensaje);
        return;
      }
      toast.success(res.mensaje);
      setMotivo("");
      setSeleccionadas([]);
      void mutate();
      onCambio();
    });
  }

  function extender() {
    const errorMotivo = validarTextoMotivo(motivoExtension, { min: 1 });
    if (!extendiendo || !fechaExtension || errorMotivo) {
      toast.error(
        !extendiendo || !fechaExtension
          ? "Indique la nueva fecha y el motivo de la extensión."
          : errorMotivo!,
      );
      return;
    }
    iniciar(async () => {
      const res = await extenderProrrogaProcesoAction(proceso.id, extendiendo.id, {
        nueva_fecha_limite: desdeInputLocal(fechaExtension),
        motivo: motivoExtension.trim(),
      });
      if (!res.ok) {
        toast.error(res.mensaje);
        return;
      }
      toast.success(res.mensaje);
      setExtendiendo(null);
      setMotivoExtension("");
      void mutate();
      onCambio();
    });
  }

  return (
    <Dialog open onOpenChange={(abierto) => (!abierto ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[92dvh] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Prórrogas · {proceso.nombre}</DialogTitle>
          <DialogDescription>
            Extienda la ventana para todo el proceso o para varios trabajadores concretos. Solo
            puede haber una prórroga vigente por alcance; para más tiempo, extienda la existente.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border p-4">
          <p className="mb-3 flex items-center gap-2 text-base font-semibold">
            <CalendarPlus aria-hidden className="size-4" /> Nueva prórroga
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prorroga-fecha" className="text-sm font-medium">
                Nueva fecha límite
              </label>
              <CampoFechaHora
                id="prorroga-fecha"
                valor={fecha}
                onCambiar={setFecha}
                min={aInputLocal(proceso.fecha_cierre)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <span className="text-sm font-medium">Alcance de la prórroga</span>
              <RadioGroup
                value={modo}
                onValueChange={(valor) => setModo(valor as "general" | "trabajadores")}
                className="flex flex-wrap gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="general" id="prorroga-general" />
                  <Label htmlFor="prorroga-general" className="font-normal">
                    Todo el proceso (general)
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="trabajadores" id="prorroga-trabajadores" />
                  <Label htmlFor="prorroga-trabajadores" className="font-normal">
                    Trabajadores específicos
                  </Label>
                </div>
              </RadioGroup>
              {modo === "trabajadores" ? (
                <SelectorParticipantes
                  procesoId={proceso.id}
                  seleccionadas={seleccionadas}
                  onCambiar={setSeleccionadas}
                  deshabilitado={pendiente}
                />
              ) : null}
            </div>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Motivo</span>
              <Textarea
                value={motivo}
                onChange={(e) => setMotivo(limpiarTextoMotivo(e.target.value))}
                rows={2}
                maxLength={500}
                placeholder="Motivo de la prórroga"
              />
            </label>
          </div>
          <Button type="button" className="mt-3 min-h-11" onClick={conceder} disabled={pendiente}>
            {pendiente ? (
              <Loader2 aria-hidden className="animate-spin" />
            ) : (
              <CalendarPlus aria-hidden />
            )}
            Conceder prórroga
          </Button>
        </div>

        <div className="grid gap-3">
          {isLoading ? (
            <VistaCargando mensaje="Cargando prórrogas…" onReintentar={() => mutate()} />
          ) : null}
          {error ? (
            <VistaError
              mensaje="No se pudieron cargar las prórrogas."
              onReintentar={() => mutate()}
            />
          ) : null}
          {data && data.length === 0 ? (
            <VistaVacia
              titulo="Sin prórrogas"
              descripcion="Este proceso todavía no tiene prórrogas."
            />
          ) : null}
          {data?.map((p) => (
            <article key={p.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {p.cedula ? `Cédula ${p.cedula}` : "General (todo el proceso)"}
                </p>
                <StatusBadge texto={p.estado} tono={TONO[p.estado]} />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Hasta {formatearFecha(p.nueva_fecha_limite)} · {p.motivo}
              </p>
              {p.estado === "VIGENTE" ? (
                extendiendo?.id === p.id ? (
                  <div className="mt-3 grid gap-2 rounded-md bg-muted p-3">
                    <CampoFechaHora
                      valor={fechaExtension}
                      onCambiar={setFechaExtension}
                      min={aInputLocal(p.nueva_fecha_limite)}
                    />
                    <Textarea
                      value={motivoExtension}
                      onChange={(e) => setMotivoExtension(limpiarTextoMotivo(e.target.value))}
                      rows={2}
                      maxLength={500}
                      placeholder="Motivo de la extensión"
                    />
                    <div className="flex gap-2">
                      <Button type="button" size="sm" onClick={extender} disabled={pendiente}>
                        Guardar extensión
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setExtendiendo(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => {
                      setExtendiendo(p);
                      setFechaExtension(aInputLocal(p.nueva_fecha_limite));
                    }}
                  >
                    Extender
                  </Button>
                )
              ) : null}
            </article>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
