"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import {
  BLOQUES_VENTANA1,
  ESTADOS_BLOQUE,
  type DatosPeriodo,
  type EstadoBloqueVentana1,
  type Periodo,
} from "../../domain/periodo";
import {
  crearPeriodoAction,
  editarPeriodoAction,
} from "../../infrastructure/actions/periodos-actions";

export function aInputFecha(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

const VACIO: DatosPeriodo = {
  nombre: "",
  descripcion: "",
  fechaApertura: "",
  fechaCierre: "",
  permiteAlternativas: false,
  permitePostulanteElegir: false,
  exigirCargoPrincipal: true,
  maxAlternativas: 1,
  bloquesVentana1: {
    academico: "OCULTO",
    experiencia: "OCULTO",
    cv: "OCULTO",
    disponibilidad: "OCULTO",
    idiomas: "OCULTO",
    certificaciones: "OCULTO",
    referencias: "OCULTO",
  },
};

/** Formulario de alta/edición de un período (solo se edita en borrador). Usado en el listado y en el detalle. */
export function FormularioPeriodo({
  abierto,
  periodo,
  onCerrar,
  onGuardado,
}: {
  abierto: boolean;
  periodo: Periodo | null;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosPeriodo>(() =>
    periodo
      ? {
          nombre: periodo.nombre,
          descripcion: periodo.descripcion,
          fechaApertura: aInputFecha(periodo.fechaApertura),
          fechaCierre: aInputFecha(periodo.fechaCierre),
          permiteAlternativas: periodo.permiteAlternativas,
          permitePostulanteElegir: periodo.permitePostulanteElegir,
          exigirCargoPrincipal: periodo.exigirCargoPrincipal,
          maxAlternativas: periodo.maxAlternativas,
          bloquesVentana1: periodo.bloquesVentana1,
        }
      : VACIO,
  );
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    setError(null);
    if (!datos.nombre.trim()) return setError("Indique el nombre del período.");
    if (!datos.fechaApertura || !datos.fechaCierre)
      return setError("Indique la fecha de apertura y la de cierre.");
    iniciar(async () => {
      const r = periodo
        ? await editarPeriodoAction(periodo.id, datos)
        : await crearPeriodoAction(datos);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(periodo ? "Período actualizado." : "Período creado.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{periodo ? "Editar período" : "Nuevo período de captación"}</DialogTitle>
          <DialogDescription>
            El período agrupa los cargos que se convocan. Mientras esté en borrador puede ajustar
            todo; al abrirlo, la configuración queda congelada.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-4">
            <h3 className="text-sm font-semibold">Datos generales</h3>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="per-nombre">Nombre *</Label>
              <Input
                id="per-nombre"
                value={datos.nombre}
                maxLength={160}
                onChange={(e) => setDatos((d) => ({ ...d, nombre: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="per-desc">Descripción</Label>
              <Textarea
                id="per-desc"
                value={datos.descripcion}
                maxLength={2000}
                className="min-h-20"
                onChange={(e) => setDatos((d) => ({ ...d, descripcion: e.target.value }))}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="per-apertura">Apertura *</Label>
                <Input
                  id="per-apertura"
                  type="datetime-local"
                  value={datos.fechaApertura}
                  onChange={(e) => setDatos((d) => ({ ...d, fechaApertura: e.target.value }))}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="per-cierre">Cierre *</Label>
                <Input
                  id="per-cierre"
                  type="datetime-local"
                  value={datos.fechaCierre}
                  onChange={(e) => setDatos((d) => ({ ...d, fechaCierre: e.target.value }))}
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-border/70 bg-muted/15 p-4">
            <div>
              <h3 className="text-sm font-semibold">Cargos y postulación</h3>
              <p className="text-xs text-muted-foreground">
                Defina si se permiten alternativas y quién elige el cargo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-background p-3">
              <Checkbox
                id="per-alt"
                checked={datos.permiteAlternativas}
                onCheckedChange={(v) =>
                  setDatos((d) => ({ ...d, permiteAlternativas: v === true }))
                }
              />
              <Label htmlFor="per-alt" className="font-normal">
                Permitir cargos alternativos
              </Label>
              {datos.permiteAlternativas ? (
                <div className="flex items-center gap-2">
                  <Label htmlFor="per-max" className="font-normal">
                    Máximo
                  </Label>
                  <Input
                    id="per-max"
                    type="number"
                    min={1}
                    max={10}
                    className="w-20"
                    value={datos.maxAlternativas}
                    onChange={(e) =>
                      setDatos((d) => ({ ...d, maxAlternativas: Number(e.target.value) || 1 }))
                    }
                  />
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-background p-3">
              <Checkbox
                id="per-elegir"
                checked={datos.permitePostulanteElegir}
                onCheckedChange={(v) =>
                  setDatos((d) => ({ ...d, permitePostulanteElegir: v === true }))
                }
              />
              <div>
                <Label htmlFor="per-elegir" className="font-normal">
                  El postulante puede elegir su cargo
                </Label>
                <p className="text-xs text-muted-foreground">
                  Si está apagado, Captación asigna el cargo y el postulante solo lo consulta.
                </p>
              </div>
            </div>
            {datos.permitePostulanteElegir ? (
              <div className="flex items-center gap-3 rounded-lg bg-background p-3">
                <Checkbox
                  id="per-principal"
                  checked={datos.exigirCargoPrincipal}
                  onCheckedChange={(v) =>
                    setDatos((d) => ({ ...d, exigirCargoPrincipal: v === true }))
                  }
                />
                <div>
                  <Label htmlFor="per-principal" className="font-normal">
                    Exigir cargo principal al enviar
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Si se apaga, el postulante puede enviar sin cargo y Captación lo asigna después.
                  </p>
                </div>
              </div>
            ) : null}
          </section>

          <fieldset className="flex flex-col gap-3 rounded-xl border border-border/70 bg-muted/15 p-4">
            <legend className="px-1 text-sm font-semibold">Bloques de datos iniciales</legend>
            <p className="text-xs text-muted-foreground">
              Identidad y contacto siempre se piden. Los bloques obligatorios impiden enviar la
              postulación si faltan.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {BLOQUES_VENTANA1.map((b) => (
                <div key={b.id} className="flex flex-col gap-1">
                  <Label htmlFor={`bloque-${b.id}`} className="font-normal">
                    {b.texto}
                  </Label>
                  <Select
                    value={datos.bloquesVentana1[b.id]}
                    onValueChange={(v) =>
                      setDatos((d) => ({
                        ...d,
                        bloquesVentana1: {
                          ...d.bloquesVentana1,
                          [b.id]: v as EstadoBloqueVentana1,
                        },
                      }))
                    }
                  >
                    <SelectTrigger id={`bloque-${b.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ESTADOS_BLOQUE.map((e) => (
                        <SelectItem key={e.valor} value={e.valor}>
                          {e.texto}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{b.ayuda}</p>
                </div>
              ))}
            </div>
          </fieldset>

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
            {pendiente ? "Guardando…" : "Guardar período"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
