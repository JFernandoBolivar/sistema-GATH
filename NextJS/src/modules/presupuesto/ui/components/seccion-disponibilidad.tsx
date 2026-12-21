"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  CircleDashed,
  FileText,
  Hash,
  Info,
  Loader2,
  Pencil,
  UploadCloud,
  Wallet,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatearTamano } from "@/modules/captacion/domain/formato";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import {
  MAX_OBSERVACIONES,
  MAX_REFERENCIA,
  validarConstancia,
  type Constancia,
  type DatosConstancia,
  type ResultadoAccion,
} from "../../domain/solicitud";
import { ConstanciaDeclarada } from "./seccion-constancia-lectura";

interface Props {
  constancia: Constancia | null;
  puedeDeclarar: boolean;
  onDeclarar: (formData: FormData) => Promise<ResultadoAccion<unknown>>;
  onDescargar: () => Promise<ResultadoAccion<{ base64: string; nombre: string }>>;
  onAviso: (tipo: "exito" | "error", mensaje: string) => void;
}

const VACIO: DatosConstancia = { referencia: "", observaciones: "", adjunto: null };

/** Paso 2 de Presupuesto: declarar la disponibilidad; si ya existe, se muestra el resumen y se corrige bajo demanda. */
export function SeccionDisponibilidad({
  constancia,
  puedeDeclarar,
  onDeclarar,
  onDescargar,
  onAviso,
}: Props) {
  const [editando, setEditando] = useState(false);
  const [v, setV] = useState<DatosConstancia>(VACIO);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [clave, setClave] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);
  const [pendiente, iniciar] = useTransition();

  // Sin constancia el formulario se muestra siempre; con constancia solo al pulsar «Corregir».
  const mostrarFormulario = puedeDeclarar && (editando || constancia === null);
  const declarada = constancia !== null;

  function abrirCorreccion() {
    setV({
      referencia: constancia?.referencia ?? "",
      observaciones: constancia?.observaciones ?? "",
      adjunto: null,
    });
    setErrores({});
    setErrorServidor(null);
    setClave((k) => k + 1);
    setEditando(true);
  }

  function cancelar() {
    setV(VACIO);
    setErrores({});
    setErrorServidor(null);
    setEditando(false);
  }

  function elegirAdjunto(archivo: File | null) {
    setV((previo) => ({ ...previo, adjunto: archivo }));
    setErrores((previos) => {
      if (!previos.adjunto) return previos;
      const { adjunto: _quitado, ...resto } = previos;
      return resto;
    });
  }

  function guardar() {
    const e = validarConstancia(v);
    setErrores(e);
    setErrorServidor(null);
    if (Object.keys(e).length > 0) return;
    const form = new FormData();
    form.set("referencia", v.referencia.trim());
    if (v.observaciones.trim()) form.set("observaciones", v.observaciones.trim());
    if (v.adjunto) form.set("adjunto", v.adjunto);
    iniciar(async () => {
      const r = await onDeclarar(form);
      if (!r.ok) {
        setErrorServidor(r.error);
        return;
      }
      setV(VACIO);
      setClave((k) => k + 1);
      setEditando(false);
      onAviso(
        "exito",
        constancia
          ? "Disponibilidad presupuestaria corregida."
          : "Disponibilidad presupuestaria declarada.",
      );
    });
  }

  return (
    <section
      className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm"
      aria-labelledby="titulo-disponibilidad"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 bg-muted/20 p-4 sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <Wallet className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Paso 2</p>
            <h3 id="titulo-disponibilidad" className="text-lg font-semibold leading-tight">
              Disponibilidad presupuestaria
            </h3>
            <p className="mt-0.5 max-w-[70ch] text-sm text-muted-foreground">
              Declare la referencia de la constancia y, si la tiene, adjunte el PDF. Presupuesto la
              usará para emitir el Punto de Cuenta.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span data-testid="estado-disponibilidad">
            <StatusBadge
              texto={declarada ? "Declarada" : "Por declarar"}
              tono={declarada ? "success" : "neutral"}
              icono={declarada ? CheckCircle2 : CircleDashed}
            />
          </span>
          {puedeDeclarar && constancia && !mostrarFormulario ? (
            <Button type="button" variant="outline" size="sm" onClick={abrirCorreccion}>
              <Pencil aria-hidden /> Corregir
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-5 p-4 sm:p-5">
        {constancia ? (
          <ConstanciaDeclarada
            constancia={constancia}
            onDescargar={onDescargar}
            onAviso={onAviso}
          />
        ) : (
          <div
            className="flex items-start gap-3 rounded-xl border border-dashed border-primary/25 bg-primary/[0.03] p-4"
            data-testid="sin-constancia"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary shadow-sm ring-1 ring-border/60">
              <Info className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                Aún no se ha declarado la disponibilidad presupuestaria.
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Registre la referencia de la constancia o del oficio para completar este paso.
              </p>
            </div>
          </div>
        )}

        {mostrarFormulario ? (
          <form
            className="flex flex-col gap-5"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              guardar();
            }}
          >
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-4">
                <div>
                  <h4 className="text-sm font-semibold">Datos de la constancia</h4>
                  <p className="text-xs text-muted-foreground">
                    La referencia identifica la partida u oficio que respalda la disponibilidad.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="constancia-referencia">
                    Referencia (partida u oficio) <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Hash
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <Input
                      id="constancia-referencia"
                      value={v.referencia}
                      maxLength={MAX_REFERENCIA}
                      onChange={(e) => setV((p) => ({ ...p, referencia: e.target.value }))}
                      aria-invalid={Boolean(errores.referencia)}
                      aria-describedby={
                        errores.referencia ? "error-referencia" : "constancia-referencia-ayuda"
                      }
                      placeholder="Ej.: Partida 4.01.01 · Oficio PRES-2026-0123"
                      className="pl-9"
                    />
                  </div>
                  {errores.referencia ? (
                    <p id="error-referencia" role="alert" className="text-sm text-danger">
                      {errores.referencia}
                    </p>
                  ) : (
                    <p id="constancia-referencia-ayuda" className="text-xs text-muted-foreground">
                      Indique la partida presupuestaria o el número de oficio.
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="constancia-observaciones">
                    Observaciones{" "}
                    <span className="font-normal text-muted-foreground">(opcional)</span>
                  </Label>
                  <Textarea
                    id="constancia-observaciones"
                    value={v.observaciones}
                    maxLength={MAX_OBSERVACIONES}
                    onChange={(e) => setV((p) => ({ ...p, observaciones: e.target.value }))}
                    className="min-h-28 resize-y"
                    aria-invalid={Boolean(errores.observaciones)}
                    aria-describedby={
                      errores.observaciones
                        ? "error-observaciones"
                        : "constancia-observaciones-ayuda"
                    }
                    placeholder="Detalles sobre la disponibilidad declarada (opcional)."
                  />
                  {errores.observaciones ? (
                    <p id="error-observaciones" role="alert" className="text-sm text-danger">
                      {errores.observaciones}
                    </p>
                  ) : (
                    <p
                      id="constancia-observaciones-ayuda"
                      className="text-xs text-muted-foreground"
                    >
                      Se mostrarán en el resumen y en el expediente.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-4">
                <div>
                  <h4 className="text-sm font-semibold">Archivo de respaldo</h4>
                  <p className="text-xs text-muted-foreground">
                    Adjunte la constancia escaneada si la tiene. Es opcional.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="constancia-adjunto">
                    Constancia en PDF{" "}
                    <span className="font-normal text-muted-foreground">(hasta 10 MB)</span>
                  </Label>
                  <label
                    htmlFor="constancia-adjunto"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setArrastrando(true);
                    }}
                    onDragLeave={() => setArrastrando(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setArrastrando(false);
                      elegirAdjunto(e.dataTransfer.files?.[0] ?? null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                      arrastrando
                        ? "border-primary bg-primary/5"
                        : "border-border bg-muted/20 hover:border-primary/40 hover:bg-primary/[0.03]",
                      errores.adjunto && "border-danger/50 bg-danger-soft/30",
                    )}
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-card text-primary shadow-sm ring-1 ring-border/60">
                      <UploadCloud className="size-5" aria-hidden />
                    </span>
                    <span className="text-sm font-medium">
                      {v.adjunto ? "Cambiar el archivo PDF" : "Seleccione o arrastre el PDF"}
                    </span>
                    <span id="constancia-adjunto-ayuda" className="text-xs text-muted-foreground">
                      Opcional · PDF hasta 10 MB
                    </span>
                    <Input
                      key={clave}
                      id="constancia-adjunto"
                      type="file"
                      accept="application/pdf,.pdf"
                      className="sr-only h-px w-px min-h-0 p-0"
                      onChange={(e) => elegirAdjunto(e.target.files?.[0] ?? null)}
                      aria-invalid={Boolean(errores.adjunto)}
                      aria-describedby={
                        errores.adjunto
                          ? "constancia-adjunto-ayuda error-adjunto"
                          : "constancia-adjunto-ayuda"
                      }
                    />
                  </label>
                  {v.adjunto ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <FileText className="size-4 shrink-0 text-primary" aria-hidden />
                        <span className="truncate font-medium">{v.adjunto.name}</span>
                        <span className="shrink-0 text-muted-foreground">
                          {formatearTamano(v.adjunto.size)}
                        </span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          elegirAdjunto(null);
                          setClave((k) => k + 1);
                        }}
                      >
                        <X aria-hidden /> Quitar
                      </Button>
                    </div>
                  ) : null}
                  {errores.adjunto ? (
                    <p id="error-adjunto" role="alert" className="text-sm text-danger">
                      {errores.adjunto}
                    </p>
                  ) : null}
                  {constancia?.tieneAdjunto ? (
                    <p className="text-xs text-muted-foreground">
                      Si no adjunta otro archivo, se conserva el PDF anterior.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {errorServidor ? (
              <p
                role="alert"
                className="rounded-lg border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
              >
                {errorServidor}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                La declaración queda registrada con su nombre y la fecha actual.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                {constancia ? (
                  <Button type="button" variant="outline" onClick={cancelar} disabled={pendiente}>
                    Cancelar
                  </Button>
                ) : null}
                <Button type="submit" disabled={pendiente} className="w-full sm:w-auto">
                  {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : null}
                  {constancia ? "Guardar corrección" : "Declarar disponibilidad"}
                </Button>
              </div>
            </div>
          </form>
        ) : null}

        {!puedeDeclarar && !constancia ? (
          <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p>
              Su perfil consulta esta solicitud; la disponibilidad presupuestaria la declara
              Presupuesto.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
