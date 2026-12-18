import { AlertTriangle, Briefcase, Building2, CalendarClock, MapPin } from "lucide-react";

import { formatearFechaHora } from "@/modules/captacion/domain/formato";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import {
  cargoPropuesto,
  describirPuntoCuenta,
  oficinaPropuesta,
  reservaVigente,
  type DetalleArea,
  type Puesto,
} from "../../domain/solicitud";
import { FichaPuesto } from "./ficha-puesto";

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  if (!valor) return null;
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="break-words text-sm font-medium">{valor}</dd>
    </div>
  );
}

function TarjetaPlaza({ puesto, titulo }: { puesto: Puesto; titulo: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/70 bg-card p-4">
      <div className="flex items-start gap-2">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {titulo}
          </p>
          <p className="break-words text-sm font-semibold">
            {puesto.cargo.nombre || "Cargo de la plaza"}
          </p>
        </div>
      </div>
      <FichaPuesto puesto={puesto} />
    </div>
  );
}

/**
 * Dos bloques diferenciados: la propuesta inicial de Captación y la plaza reservada (verdad principal desde la
 * reserva). Si difieren, se avisa para que nadie dé por hecho que se aprueba/contrata la propuesta.
 */
export function ResumenPropuesta({
  detalle,
  mostrarDecision = false,
}: {
  detalle: DetalleArea;
  mostrarDecision?: boolean;
}) {
  const { expediente, reserva, puesto, coincidePropuesta } = detalle;
  const propuesta = expediente.propuesta;
  const vigente = reservaVigente(reserva);
  const plaza = reserva?.puesto ?? puesto;
  const nombres = propuesta.nombres ?? {};
  const cargo = cargoPropuesto(propuesta);
  const oficina = oficinaPropuesta(propuesta);
  const detalleOficina = [
    nombres.direccion_general,
    nombres.direccion_linea,
    nombres.coordinacion,
    nombres.dependencia,
  ]
    .filter(Boolean)
    .join(" › ");
  const estadoPlaza =
    mostrarDecision && detalle.puntoCuenta
      ? describirPuntoCuenta(detalle.puntoCuenta.estado)
      : null;

  return (
    <section aria-label="Propuesta y plaza reservada" className="flex flex-col gap-3">
      {!coincidePropuesta && plaza ? (
        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning"
          data-testid="aviso-plaza-distinta"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold">
              La plaza reservada es distinta de la propuesta de Captación
            </p>
            <p className="mt-0.5">
              Desde la reserva, la plaza reservada es la que se usa para el Punto de Cuenta, la
              decisión y la contratación. La propuesta queda solo como referencia inicial.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <Briefcase className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div>
                <h3 className="text-base font-semibold">Propuesta de Captación</h3>
                <p className="text-xs text-muted-foreground">
                  Intención inicial de cargo y oficina
                </p>
              </div>
            </div>
            {!coincidePropuesta && plaza && vigente ? (
              <StatusBadge texto="Reemplazada por la plaza reservada" tono="warning" />
            ) : null}
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Dato etiqueta="Cargo" valor={cargo} />
            <Dato etiqueta="Oficina" valor={oficina} />
            <Dato etiqueta="Cargo específico" valor={nombres.cargo_especifico ?? ""} />
            <Dato etiqueta="Tipo de nómina" valor={nombres.tipo_nomina ?? ""} />
            {detalleOficina && detalleOficina !== oficina ? (
              <div className="sm:col-span-2">
                <Dato etiqueta="Ubicación organizativa" valor={detalleOficina} />
              </div>
            ) : null}
            {expediente.observaciones ? (
              <div className="sm:col-span-2">
                <Dato etiqueta="Observaciones de Captación" valor={expediente.observaciones} />
              </div>
            ) : null}
          </dl>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <Building2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <div>
                <h3 className="text-base font-semibold">
                  {reserva ? "Plaza reservada" : "Plaza del Punto de Cuenta"}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {reserva
                    ? "Dato principal desde la reserva"
                    : plaza
                      ? "Plaza asociada al ingreso"
                      : "Aún sin plaza reservada"}
                </p>
              </div>
            </div>
            {reserva ? (
              <StatusBadge
                texto={
                  vigente
                    ? "Reserva vigente"
                    : reserva.estado === "ACTIVA"
                      ? "Reserva vencida"
                      : `Reserva ${reserva.estado.toLowerCase()}`
                }
                tono={vigente ? "success" : "warning"}
              />
            ) : estadoPlaza ? (
              <StatusBadge texto={estadoPlaza.etiqueta} tono={estadoPlaza.tono} />
            ) : null}
          </div>
          {plaza ? (
            <>
              <TarjetaPlaza
                puesto={plaza}
                titulo={reserva ? "Puesto reservado" : "Puesto asociado"}
              />
              {reserva ? (
                <p
                  className="flex items-start gap-2 text-sm text-muted-foreground"
                  data-testid="reserva-vence"
                >
                  <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    Reservado por {reserva.reservadoPor || "Presupuesto"}
                    {reserva.reservadoEl ? ` el ${formatearFechaHora(reserva.reservadoEl)}` : ""} ·
                    vence el <strong>{formatearFechaHora(reserva.venceEl)}</strong>
                    {!vigente ? " (vencida)" : ""}
                  </span>
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground" data-testid="sin-reserva">
              Todavía no hay una plaza reservada para este postulante.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
