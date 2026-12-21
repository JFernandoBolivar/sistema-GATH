"use client";

import { useRef, useState, useTransition } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  Info,
  Loader2,
  ShieldAlert,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { LIMITES_TEXTO } from "@/shared/domain/validation/limites-texto";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import type { ResultadoAccion, ResultadoPsicofisico } from "../../domain/expediente";
import { formatearFecha, formatearFechaHora, formatearTamano } from "../../domain/formato";
import {
  hoyEnVenezuela,
  validarPsicofisico,
  type ValoresPsicofisico,
} from "../../domain/psicofisico";

interface Props {
  psicofisico: ResultadoPsicofisico;
  /** Permiso `postulacion.registrar_psicofisico` y estado que aún lo admite. */
  puedeRegistrar: boolean;
  /** Causa real por la que no se puede registrar (estado o permiso). */
  motivoSinEdicion?: string;
  onRegistrar: (formData: FormData) => Promise<ResultadoAccion<ResultadoPsicofisico>>;
  onDescargarInforme: () => Promise<ResultadoAccion<{ base64: string; nombre: string }>>;
  /** Tras registrar: la vista recarga el detalle (las acciones disponibles cambian). */
  onRegistrado: () => void;
  /** Avisos (toast) sin acoplar el componente a la librería. */
  onAviso: (tipo: "exito" | "error", mensaje: string) => void;
}

const VACIO: ValoresPsicofisico = {
  resultado: "",
  fechaAplicacion: "",
  observaciones: "",
  informe: null,
};

function valoresDe(r: ResultadoPsicofisico): ValoresPsicofisico {
  return {
    resultado: r.resultado ?? "",
    fechaAplicacion: r.fechaAplicacion ?? "",
    observaciones: r.observaciones ?? "",
    informe: null,
  };
}

function CampoInformePdf({
  archivo,
  onCambio,
  error,
  clave,
}: {
  archivo: File | null;
  onCambio: (archivo: File | null) => void;
  error?: string;
  clave: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);

  function elegir(nuevo: File | null) {
    onCambio(nuevo);
    if (!nuevo && inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="psico-informe">
        Informe PDF{" "}
        <span className="font-normal text-muted-foreground">(opcional, hasta 10 MB)</span>
      </Label>
      <label
        htmlFor="psico-informe"
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          elegir(e.dataTransfer.files?.[0] ?? null);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
          arrastrando
            ? "border-primary bg-primary/5"
            : "border-border bg-muted/20 hover:border-primary/40 hover:bg-muted/30",
          error && "border-danger/50 bg-danger-soft/30",
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-card text-primary shadow-sm">
          <UploadCloud className="size-5" aria-hidden />
        </span>
        <span className="text-sm font-medium">
          {archivo ? "Cambiar el informe PDF" : "Seleccione o arrastre el informe PDF"}
        </span>
        <span id="psico-informe-ayuda" className="text-xs text-muted-foreground">
          PDF · máximo 10 MB
        </span>
        <Input
          ref={inputRef}
          key={clave}
          id="psico-informe"
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only h-px w-px min-h-0 p-0"
          onChange={(e) => elegir(e.target.files?.[0] ?? null)}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? "psico-informe-ayuda psico-informe-error" : "psico-informe-ayuda"
          }
        />
      </label>
      {archivo && (
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-2">
            <FileText className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="truncate font-medium">{archivo.name}</span>
            <span className="shrink-0 text-muted-foreground">{formatearTamano(archivo.size)}</span>
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => elegir(null)}>
            <X aria-hidden /> Quitar
          </Button>
        </div>
      )}
      {error ? (
        <p id="psico-informe-error" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SeccionPsicofisico({
  psicofisico,
  puedeRegistrar,
  motivoSinEdicion,
  onRegistrar,
  onDescargarInforme,
  onRegistrado,
  onAviso,
}: Props) {
  const registrado = psicofisico.resultado !== null;
  const [editando, setEditando] = useState(!registrado);
  const [v, setV] = useState<ValoresPsicofisico>(() => valoresDe(psicofisico));
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const [descargando, setDescargando] = useState(false);
  const [claveArchivo, setClaveArchivo] = useState(0);

  function abrirCorreccion() {
    setV(valoresDe(psicofisico));
    setErrores({});
    setErrorServidor(null);
    setClaveArchivo((k) => k + 1);
    setEditando(true);
  }

  function cancelar() {
    setV(VACIO);
    setErrores({});
    setErrorServidor(null);
    setEditando(false);
  }

  function guardar() {
    const e = validarPsicofisico(v);
    setErrores(e);
    setErrorServidor(null);
    if (Object.keys(e).length > 0) return;
    const form = new FormData();
    form.set("resultado", v.resultado);
    form.set("fecha_aplicacion", v.fechaAplicacion);
    if (v.observaciones.trim()) form.set("observaciones", v.observaciones.trim());
    if (v.informe) form.set("informe", v.informe);
    iniciar(async () => {
      const r = await onRegistrar(form);
      if (!r.ok) {
        setErrorServidor(r.error);
        return;
      }
      setV(VACIO);
      setClaveArchivo((k) => k + 1);
      setEditando(false);
      onAviso(
        "exito",
        registrado ? "Resultado psicofísico corregido." : "Resultado psicofísico registrado.",
      );
      onRegistrado();
    });
  }

  async function descargar() {
    setDescargando(true);
    const r = await onDescargarInforme();
    setDescargando(false);
    if (!r.ok) {
      onAviso("error", r.error);
      return;
    }
    const bytes = Uint8Array.from(atob(r.data.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = r.data.nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex flex-col gap-5">
      {registrado ? (
        <section className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Resultado registrado
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {psicofisico.resultado === "APTO" ? (
                  <StatusBadge texto="Apto" tono="success" icono={CheckCircle2} />
                ) : (
                  <StatusBadge texto="No apto" tono="danger" icono={XCircle} />
                )}
                <span className="text-sm text-muted-foreground">
                  Aplicado el{" "}
                  {formatearFecha(
                    psicofisico.fechaAplicacion
                      ? `${psicofisico.fechaAplicacion}T12:00:00-04:00`
                      : null,
                  )}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {psicofisico.tieneInforme ? (
                <Button type="button" variant="outline" onClick={descargar} disabled={descargando}>
                  {descargando ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : (
                    <Download aria-hidden />
                  )}
                  Descargar informe PDF{" "}
                  {psicofisico.informeTamano
                    ? `(${formatearTamano(psicofisico.informeTamano)})`
                    : ""}
                </Button>
              ) : (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FileText className="size-4" aria-hidden /> Sin informe adjunto
                </p>
              )}
              {puedeRegistrar && !editando ? (
                <Button type="button" variant="outline" onClick={abrirCorreccion}>
                  Corregir resultado
                </Button>
              ) : null}
            </div>
          </div>
          {psicofisico.sugiereRechazo ? (
            <p className="mt-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-card p-3 text-sm">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <span>
                <strong className="font-semibold">El resultado no es apto:</strong> se sugiere
                rechazar el expediente. La decisión es de Captación.
              </span>
            </p>
          ) : null}
          {psicofisico.observaciones ? (
            <p className="mt-4 text-sm text-pretty">{psicofisico.observaciones}</p>
          ) : null}
          <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
            Registrado{" "}
            {psicofisico.registradoEl ? `el ${formatearFechaHora(psicofisico.registradoEl)}` : ""}
            {psicofisico.registradoPor ? ` por C.I. ${psicofisico.registradoPor}` : ""}.
          </p>
        </section>
      ) : (
        <p className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <span>
            <strong className="font-medium text-foreground">
              Aún no hay resultado psicofísico.
            </strong>{" "}
            {psicofisico.obligatorio
              ? "Es obligatorio para abrir el expediente hacia Presupuesto."
              : "No es obligatorio para abrir hacia Presupuesto."}
          </span>
        </p>
      )}

      {puedeRegistrar && editando ? (
        <form
          className="flex flex-col rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            guardar();
          }}
          noValidate
        >
          <div className="flex flex-col gap-1 border-b pb-4">
            <h3 className="text-base font-semibold">
              {registrado
                ? "Corregir el resultado psicofísico"
                : "Registrar el resultado psicofísico"}
            </h3>
            <p className="text-sm text-pretty text-muted-foreground">
              Registre el concepto del test y, si lo tiene, adjunte el informe firmado. Quedará en
              el expediente.
            </p>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-5">
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">
                  Resultado <span className="text-muted-foreground">*</span>
                </legend>
                <RadioGroup
                  value={v.resultado}
                  onValueChange={(valor) =>
                    setV((p) => ({ ...p, resultado: valor as "APTO" | "NO_APTO" | "" }))
                  }
                  className="grid grid-cols-2 gap-3"
                  aria-label="Resultado psicofísico"
                >
                  {(
                    [
                      ["APTO", "Apto"],
                      ["NO_APTO", "No apto"],
                    ] as const
                  ).map(([valor, etiqueta]) => {
                    const activo = v.resultado === valor;
                    return (
                      <Label
                        key={valor}
                        htmlFor={`psico-resultado-${valor}`}
                        className={cn(
                          "flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors",
                          activo
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border bg-background",
                        )}
                      >
                        <RadioGroupItem id={`psico-resultado-${valor}`} value={valor} />
                        {etiqueta}
                      </Label>
                    );
                  })}
                </RadioGroup>
                {errores.resultado ? (
                  <p className="text-sm text-danger">{errores.resultado}</p>
                ) : null}
              </fieldset>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="psico-fecha">
                  Fecha de aplicación <span className="text-muted-foreground">*</span>
                </Label>
                <Input
                  id="psico-fecha"
                  type="date"
                  max={hoyEnVenezuela()}
                  value={v.fechaAplicacion}
                  onChange={(e) => setV((p) => ({ ...p, fechaAplicacion: e.target.value }))}
                  aria-invalid={Boolean(errores.fechaAplicacion)}
                />
                {errores.fechaAplicacion ? (
                  <p className="text-sm text-danger">{errores.fechaAplicacion}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="psico-observaciones">
                  Observaciones{" "}
                  <span className="font-normal text-muted-foreground">(opcional)</span>
                </Label>
                <Textarea
                  id="psico-observaciones"
                  value={v.observaciones}
                  onChange={(e) => setV((p) => ({ ...p, observaciones: e.target.value }))}
                  maxLength={LIMITES_TEXTO.observacion.max}
                  className="min-h-28 resize-y"
                />
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <CampoInformePdf
                archivo={v.informe}
                onCambio={(informe) => setV((p) => ({ ...p, informe }))}
                error={errores.informe}
                clave={claveArchivo}
              />
              <div className="rounded-lg bg-muted/30 p-4 text-sm">
                <p className="flex items-center gap-2 font-medium">
                  <FileText className="size-4 text-primary" aria-hidden /> Sobre el informe
                </p>
                <p className="mt-1 text-pretty text-muted-foreground">
                  Adjunte el informe en PDF. Se guarda con el expediente y Captación podrá
                  descargarlo después.
                </p>
              </div>
            </div>
          </div>

          {errorServidor ? (
            <p
              role="alert"
              className="mt-5 rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {errorServidor}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              El resultado y el informe quedan registrados en el historial.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {registrado ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={cancelar}
                  disabled={pendiente}
                  className="w-full sm:w-auto"
                >
                  Cancelar
                </Button>
              ) : null}
              <Button type="submit" className="w-full sm:w-auto" disabled={pendiente}>
                {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {registrado ? "Guardar corrección" : "Registrar resultado"}
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {!puedeRegistrar ? (
        <p className="text-sm text-muted-foreground">
          {motivoSinEdicion ?? "No se puede registrar el resultado."}
        </p>
      ) : null}
    </div>
  );
}
