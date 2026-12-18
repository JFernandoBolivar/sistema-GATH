import { CheckCircle2, XCircle } from "lucide-react";

import { formatearFechaHora } from "@/modules/captacion/domain/formato";
import { describirEstado } from "@/modules/captacion/domain/expediente";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import type { DetalleArea } from "@/modules/presupuesto/domain/solicitud";

/**
 * Resultado de la decisión de Dirección General (aprobado/rechazado) con actor, fecha y motivo.
 * Se muestra cuando el Punto de Cuenta ya fue decidido, aunque el expediente haya avanzado después.
 */
export function ResumenDecision({ detalle }: { detalle: DetalleArea }) {
  const pc = detalle.puntoCuenta;
  const estado = pc?.estado;
  const aprobado = estado === "FIRMADO" || detalle.expediente.estado === "APROBADO";
  const rechazado = estado === "RECHAZADO" || detalle.expediente.estado === "RECHAZADO_DIRECCION";
  if (!aprobado && !rechazado) return null;

  const asiento = [...detalle.historial]
    .reverse()
    .find((h) => h.estadoDestino === "APROBADO" || h.estadoDestino === "RECHAZADO_DIRECCION");
  const fecha = pc?.decididoEl ?? asiento?.fecha ?? null;
  const quien = asiento?.actorNombre || pc?.decididoPor || asiento?.actorCedula || "";
  const motivo = rechazado ? (asiento?.motivo ?? "") : "";

  return (
    <section
      role="status"
      aria-label="Resultado de la decisión"
      data-testid="resumen-decision"
      className={
        aprobado
          ? "flex items-start gap-3 rounded-xl border border-success/40 bg-success-soft p-4 shadow-sm"
          : "flex items-start gap-3 rounded-xl border border-danger/40 bg-danger-soft p-4 shadow-sm"
      }
    >
      {aprobado ? (
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
      ) : (
        <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-semibold text-foreground">
            {aprobado
              ? "Ingreso aprobado por Dirección General"
              : "Ingreso rechazado por Dirección General"}
          </p>
          <StatusBadge
            texto={aprobado ? "Aprobado y firmado" : "Rechazado"}
            tono={aprobado ? "success" : "danger"}
          />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {quien ? `Decidido por ${quien}` : "Decisión registrada"}
          {fecha ? ` el ${formatearFechaHora(fecha)}` : ""}.
          {detalle.expediente.estado &&
          detalle.expediente.estado !== "EN_DIRECCION_GENERAL" &&
          !(aprobado && detalle.expediente.estado === "APROBADO") &&
          !(rechazado && detalle.expediente.estado === "RECHAZADO_DIRECCION")
            ? ` Estado actual del expediente: ${describirEstado(detalle.expediente.estado).etiqueta}.`
            : ""}
        </p>
        {motivo ? (
          <p className="mt-2 rounded-lg border bg-card/70 p-2.5 text-sm">
            <span className="font-semibold">Motivo:</span> {motivo}
          </p>
        ) : null}
      </div>
    </section>
  );
}
