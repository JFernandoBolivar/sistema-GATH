"use client";

import { useState } from "react";
import { AlertTriangle, CalendarClock, Loader2, MapPin } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { formatearFechaHora } from "@/modules/captacion/domain/formato";
import { reservaVigente, type FiltrosVacantes, type PaginaVacantes, type Reserva, type ResultadoAccion } from "../../domain/solicitud";
import { DialogoVacantes, type PropuestaParaVacantes } from "./dialogo-vacantes";
import { FichaPuesto } from "./ficha-puesto";

interface Props {
  reserva: Reserva | null;
  /** Permiso de reservar y expediente en EN_PRESUPUESTO. */
  puedeEditar: boolean;
  cargarVacantes: (filtros: FiltrosVacantes) => Promise<ResultadoAccion<PaginaVacantes>>;
  /** Devuelve el error en español o `null`. */
  onReservar: (puestoId: number, motivo?: string) => Promise<string | null>;
  onLiberar: () => Promise<string | null>;
  /** Caché del panel de vacantes (por expediente). */
  claveCache?: string;
  propuesta?: PropuestaParaVacantes;
  /** False si la plaza reservada difiere de la propuesta de Captación. */
  coincidePropuesta?: boolean;
}

/** Paso 1 de Presupuesto: reservar, cambiar o liberar el puesto. */
export function SeccionPuesto({
  reserva,
  puedeEditar,
  cargarVacantes,
  onReservar,
  onLiberar,
  claveCache,
  propuesta,
  coincidePropuesta = true,
}: Props) {
  const [eligiendo, setEligiendo] = useState(false);
  const [confirmaLiberar, setConfirmaLiberar] = useState(false);
  const [liberando, setLiberando] = useState(false);
  const [errorLiberar, setErrorLiberar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const vigente = reservaVigente(reserva);

  async function liberar() {
    setLiberando(true);
    setErrorLiberar(null);
    const e = await onLiberar();
    setLiberando(false);
    if (e) {
      setErrorLiberar(e);
      return;
    }
    setConfirmaLiberar(false);
    setError(null);
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="titulo-puesto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Paso 1</p>
          <h3 id="titulo-puesto" className="flex items-center gap-2 text-lg font-semibold">
            <MapPin className="size-5 text-primary" aria-hidden /> Reservar puesto
          </h3>
        </div>
        {puedeEditar && !vigente ? (
          <Button type="button" onClick={() => setEligiendo(true)}>
            {reserva && reserva.estado === "ACTIVA" ? "Elegir puesto de nuevo" : "Reservar puesto"}
          </Button>
        ) : null}
      </div>

      {vigente && reserva?.puesto ? (
        <>
          <FichaPuesto puesto={reserva.puesto} />
          {!coincidePropuesta ? (
            <p className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm font-medium text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              La plaza reservada es distinta de la propuesta de Captación. Desde la reserva, esta plaza es la que se
              aprueba y contrata.
            </p>
          ) : null}
          <p className="flex items-start gap-2 text-sm text-muted-foreground" data-testid="reserva-vence">
            <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Reservado por {reserva.reservadoPor || "Presupuesto"}
              {reserva.reservadoEl ? ` el ${formatearFechaHora(reserva.reservadoEl)}` : ""} · vence el{" "}
              <strong>{formatearFechaHora(reserva.venceEl)}</strong>
            </span>
          </p>
          {puedeEditar ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => setEligiendo(true)}>Cambiar puesto</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setErrorLiberar(null);
                  setConfirmaLiberar(true);
                }}
                disabled={liberando}
              >
                {liberando ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Liberar reserva
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground" data-testid="sin-reserva">
          {reserva && reserva.estado === "ACTIVA"
            ? "La reserva anterior venció. Elija un puesto vacante de nuevo."
            : "Todavía no hay un puesto reservado para este postulante. Seleccione una plaza vacante compatible con la propuesta."}
        </p>
      )}

      {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}

      {eligiendo ? (
        <DialogoVacantes
          claveCache={claveCache}
          titulo={vigente ? "Cambiar el puesto reservado" : "Reservar puesto"}
          cargar={cargarVacantes}
          propuesta={propuesta}
          onReservar={async (id, motivo) => {
            const e = await onReservar(id, motivo);
            if (!e) {
              setEligiendo(false);
              setError(null);
            }
            return e;
          }}
          onCerrar={() => setEligiendo(false)}
        />
      ) : null}

      <AlertDialog open={confirmaLiberar} onOpenChange={(a) => (!a && !liberando ? setConfirmaLiberar(false) : undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Liberar la reserva</AlertDialogTitle>
            <AlertDialogDescription>
              El puesto {reserva?.puesto?.codigo ?? ""} volverá a estar disponible y deberá elegir otro antes de emitir el Punto de Cuenta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {errorLiberar ? (
            <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{errorLiberar}</p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={liberando}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={liberando}
              onClick={(e) => {
                e.preventDefault();
                void liberar();
              }}
            >
              {liberando ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Liberar puesto
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
