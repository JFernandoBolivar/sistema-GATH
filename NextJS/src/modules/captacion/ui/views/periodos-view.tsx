"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import useSWR from "swr";
import { CalendarDays, Check, Copy, DoorClosed, DoorOpen, Pencil, Plus } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/shared/ui/components/page-header";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/components/select";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { ESTADO_PERIODO, BLOQUES_VENTANA1, ESTADOS_BLOQUE, type BloqueVentana1, type DatosPeriodo, type EstadoBloqueVentana1, type Periodo } from "../../domain/periodo";
import {
  abrirPeriodoAction,
  cerrarPeriodoAction,
  copiarPeriodoAction,
  crearPeriodoAction,
  editarPeriodoAction,
  listarPeriodosAction,
} from "../../infrastructure/actions/periodos-actions";

const ESTADOS = [
  { valor: "", texto: "Todos" },
  { valor: "BORRADOR", texto: "Borradores" },
  { valor: "ABIERTO", texto: "Abiertos" },
  { valor: "CERRADO", texto: "Cerrados" },
];

function fecha(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeStyle: "short" }).format(d);
}

function aInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

const VACIO: DatosPeriodo = {
  nombre: "", descripcion: "", fechaApertura: "", fechaCierre: "", permiteAlternativas: false,
  permitePostulanteElegir: false, exigirCargoPrincipal: true, maxAlternativas: 1,
  bloquesVentana1: {
    academico: "OCULTO", experiencia: "OCULTO", cv: "OCULTO", disponibilidad: "OCULTO",
    idiomas: "OCULTO", certificaciones: "OCULTO", referencias: "OCULTO",
  },
};

function FormularioPeriodo({
  abierto, periodo, onCerrar, onGuardado,
}: {
  abierto: boolean;
  periodo: Periodo | null;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosPeriodo>(() => periodo ? {
    nombre: periodo.nombre, descripcion: periodo.descripcion, fechaApertura: aInput(periodo.fechaApertura),
    fechaCierre: aInput(periodo.fechaCierre), permiteAlternativas: periodo.permiteAlternativas,
    permitePostulanteElegir: periodo.permitePostulanteElegir,
    exigirCargoPrincipal: periodo.exigirCargoPrincipal,
    maxAlternativas: periodo.maxAlternativas, bloquesVentana1: periodo.bloquesVentana1,
  } : VACIO);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    setError(null);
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
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{periodo ? "Editar período" : "Nuevo período de captación"}</DialogTitle>
          <DialogDescription>
            El período agrupa los cargos que se convocan. Mientras esté en borrador puede ajustar todo.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="per-nombre">Nombre *</Label>
            <Input id="per-nombre" value={datos.nombre} maxLength={160} onChange={(e) => setDatos((d) => ({ ...d, nombre: e.target.value }))} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="per-desc">Descripción</Label>
            <Textarea id="per-desc" value={datos.descripcion} maxLength={2000} className="min-h-20" onChange={(e) => setDatos((d) => ({ ...d, descripcion: e.target.value }))} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="per-apertura">Apertura *</Label>
              <Input id="per-apertura" type="datetime-local" value={datos.fechaApertura} onChange={(e) => setDatos((d) => ({ ...d, fechaApertura: e.target.value }))} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="per-cierre">Cierre *</Label>
              <Input id="per-cierre" type="datetime-local" value={datos.fechaCierre} onChange={(e) => setDatos((d) => ({ ...d, fechaCierre: e.target.value }))} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/30 p-3">
            <Checkbox id="per-alt" checked={datos.permiteAlternativas} onCheckedChange={(v) => setDatos((d) => ({ ...d, permiteAlternativas: v === true }))} />
            <Label htmlFor="per-alt" className="font-normal">Permitir cargos alternativos</Label>
            {datos.permiteAlternativas ? (
              <div className="flex items-center gap-2">
                <Label htmlFor="per-max" className="font-normal">Máximo</Label>
                <Input id="per-max" type="number" min={1} max={10} className="w-20" value={datos.maxAlternativas} onChange={(e) => setDatos((d) => ({ ...d, maxAlternativas: Number(e.target.value) || 1 }))} />
              </div>
            ) : null}
          </div>
          <div className="flex items-center gap-3 rounded-lg bg-muted/30 p-3">
            <Checkbox id="per-elegir" checked={datos.permitePostulanteElegir} onCheckedChange={(v) => setDatos((d) => ({ ...d, permitePostulanteElegir: v === true }))} />
            <div>
              <Label htmlFor="per-elegir" className="font-normal">El postulante puede elegir su cargo</Label>
              <p className="text-xs text-muted-foreground">Si está apagado, Captación asigna el cargo y el postulante solo lo consulta.</p>
            </div>
          </div>
          {datos.permitePostulanteElegir ? (
            <div className="flex items-center gap-3 rounded-lg bg-muted/30 p-3">
              <Checkbox id="per-principal" checked={datos.exigirCargoPrincipal} onCheckedChange={(v) => setDatos((d) => ({ ...d, exigirCargoPrincipal: v === true }))} />
              <div>
                <Label htmlFor="per-principal" className="font-normal">Exigir cargo principal al enviar</Label>
                <p className="text-xs text-muted-foreground">Si se apaga, el postulante puede enviar sin cargo y Captación lo asigna después.</p>
              </div>
            </div>
          ) : null}

          <fieldset className="flex flex-col gap-3 rounded-lg border border-border/70 p-3">
            <legend className="px-1 text-sm font-medium">Bloques de la Ventana 1</legend>
            <p className="text-xs text-muted-foreground">
              Identidad y contacto siempre se piden. Los bloques obligatorios impiden enviar la postulación si faltan.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {BLOQUES_VENTANA1.map((b) => (
                <div key={b.id} className="flex flex-col gap-1">
                  <Label htmlFor={`bloque-${b.id}`} className="font-normal">{b.texto}</Label>
                  <Select
                    value={datos.bloquesVentana1[b.id]}
                    onValueChange={(v) => setDatos((d) => ({
                      ...d, bloquesVentana1: { ...d.bloquesVentana1, [b.id]: v as EstadoBloqueVentana1 },
                    }))}
                  >
                    <SelectTrigger id={`bloque-${b.id}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ESTADOS_BLOQUE.map((e) => <SelectItem key={e.valor} value={e.valor}>{e.texto}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{b.ayuda}</p>
                </div>
              ))}
            </div>
          </fieldset>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoCopiar({ periodo, onCerrar, onCopiado }: { periodo: Periodo; onCerrar: () => void; onCopiado: () => void }) {
  const [nombre, setNombre] = useState(`Copia de ${periodo.nombre}`);
  const [apertura, setApertura] = useState("");
  const [cierre, setCierre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function copiar() {
    setError(null);
    iniciar(async () => {
      const r = await copiarPeriodoAction(periodo.id, { nombre, fechaApertura: apertura, fechaCierre: cierre });
      if (!r.ok) return setError(r.error);
      toast.success("Período copiado.");
      onCopiado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Copiar período</DialogTitle>
          <DialogDescription>Se copian los cargos, requisitos y documentos. El nuevo período queda en borrador.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cop-nombre">Nombre</Label>
            <Input id="cop-nombre" value={nombre} maxLength={160} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cop-apertura">Apertura *</Label>
              <Input id="cop-apertura" type="datetime-local" value={apertura} onChange={(e) => setApertura(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cop-cierre">Cierre *</Label>
              <Input id="cop-cierre" type="datetime-local" value={cierre} onChange={(e) => setCierre(e.target.value)} />
            </div>
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button>
          <Button type="button" onClick={copiar} disabled={pendiente}>{pendiente ? "Copiando…" : "Copiar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PeriodosView() {
  const { data: session } = useSession();
  const gestiona = tienePermiso(session?.user?.permisos, "postulacion.gestionar_periodos");
  const [estado, setEstado] = useState("");
  const [form, setForm] = useState<{ periodo: Periodo | null } | null>(null);
  const [copiar, setCopiar] = useState<Periodo | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { data, error, isLoading, mutate } = useSWR(["periodos-captacion", estado], async () => {
    const r = await listarPeriodosAction({ estado, limit: 100 });
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  function ejecutar(fn: () => Promise<{ ok: boolean; error?: string }>) {
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) {
        toast.error(r.error ?? "No fue posible completar la acción.");
        return;
      }
      toast.success("Listo.");
      void mutate();
    });
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PageHeader
        titulo="Períodos de captación"
        descripcion="Agrupe cargos y requisitos por convocatoria. La configuración se congela al abrir el período."
        accion={gestiona ? (
          <Button type="button" className="min-h-11" onClick={() => setForm({ periodo: null })}>
            <Plus aria-hidden /> Nuevo período
          </Button>
        ) : undefined}
      />
      <div className="flex max-w-sm flex-col gap-1.5">
        <Label htmlFor="filtro-estado">Estado</Label>
        <Select value={estado || "todos"} onValueChange={(v) => setEstado(v === "todos" ? "" : v)}>
          <SelectTrigger id="filtro-estado" className="min-h-11"><SelectValue /></SelectTrigger>
          <SelectContent>
            {ESTADOS.map((e) => <SelectItem key={e.valor || "todos"} value={e.valor || "todos"}>{e.texto}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? <VistaCargando mensaje="Cargando períodos…" onReintentar={() => mutate()} /> : null}
      {error ? <VistaError mensaje={error instanceof Error ? error.message : "No fue posible cargar los períodos."} onReintentar={() => mutate()} /> : null}
      {data && data.results.length === 0 ? <VistaVacia titulo="No hay períodos" descripcion="Cree el primero para empezar a convocar cargos." /> : null}

      <ul className="flex flex-col gap-4">
        {data?.results.map((p) => {
          const e = ESTADO_PERIODO[p.estado];
          return (
            <li key={p.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold"><Link href={`/captacion/periodos/${p.id}`} className="hover:underline">{p.nombre}</Link></h2>
                  {p.descripcion ? <p className="mt-1 text-sm text-muted-foreground text-pretty">{p.descripcion}</p> : null}
                </div>
                <StatusBadge texto={e.texto} tono={e.tono} />
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Apertura</dt><dd className="font-medium">{fecha(p.fechaApertura)}</dd></div>
                <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Cierre</dt><dd className="font-medium">{fecha(p.fechaCierre)}</dd></div>
                <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Cargos</dt><dd className="font-medium">{p.puestos}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                <Button asChild variant="outline" size="sm"><Link href={`/captacion/periodos/${p.id}`}><CalendarDays aria-hidden /> Ver cargos</Link></Button>
                {gestiona && p.estado === "BORRADOR" ? (
                  <>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ periodo: p })}><Pencil aria-hidden /> Editar</Button>
                    <Button type="button" size="sm" onClick={() => ejecutar(() => abrirPeriodoAction(p.id))} disabled={pendiente}><DoorOpen aria-hidden /> Abrir</Button>
                  </>
                ) : null}
                {gestiona && p.estado === "ABIERTO" ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => ejecutar(() => cerrarPeriodoAction(p.id))} disabled={pendiente}><DoorClosed aria-hidden /> Cerrar</Button>
                ) : null}
                {gestiona ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setCopiar(p)}><Copy aria-hidden /> Copiar</Button>
                ) : null}
                {p.estado === "ABIERTO" ? <span className="inline-flex items-center gap-1 text-xs text-success"><Check className="size-3.5" aria-hidden /> Configuración congelada</span> : null}
              </div>
            </li>
          );
        })}
      </ul>

      {form ? <FormularioPeriodo abierto periodo={form.periodo} onCerrar={() => setForm(null)} onGuardado={() => void mutate()} /> : null}
      {copiar ? <DialogoCopiar periodo={copiar} onCerrar={() => setCopiar(null)} onCopiado={() => void mutate()} /> : null}
    </div>
  );
}
