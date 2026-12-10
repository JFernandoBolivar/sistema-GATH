"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowLeft, Download, ListChecks, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/shared/ui/components/page-header";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import type { CoberturaProcesoDTO } from "../../../application/dtos/proceso-dto";
import {
  descargarCoberturaProcesoAction,
  obtenerCoberturaProcesoAction,
  obtenerProcesoAction,
} from "../../../infrastructure/actions/procesos-actions";
import { PRESENTACION_ESTADO } from "../../estado-solicitud-ui";
import { PRESENTACION_PROCESO } from "./estado-proceso-ui";
import { formatearFecha } from "./formato";

const ETIQUETAS_ESTADO: Record<string, string> = {
  SOLICITADA: "Solicitadas",
  HABILITADA: "Habilitadas",
  DEVUELTA: "Devueltas",
  ENVIADA: "En revisión",
  APROBADA: "Aprobadas",
  APROBADA_PARCIAL: "Aprobadas en parte",
  RECHAZADA: "Rechazadas",
  EXPIRADA: "Vencidas",
};

export default function CoberturaProcesoPage({ procesoId }: { procesoId: string }) {
  const [descargando, setDescargando] = useState(false);
  const proceso = useSWR(["proceso", procesoId], async () => {
    const res = await obtenerProcesoAction(procesoId);
    if (!res.ok) throw new Error(res.mensaje);
    return res.datos;
  });
  const cobertura = useSWR(["proceso-cobertura", procesoId], async () => {
    const res = await obtenerCoberturaProcesoAction(procesoId);
    if (!res.ok) throw new Error(res.mensaje);
    return res.datos;
  });

  if (proceso.isLoading)
    return <VistaCargando mensaje="Cargando proceso…" onReintentar={() => proceso.mutate()} />;
  if (proceso.error || !proceso.data) {
    return (
      <VistaError mensaje="No se pudo cargar el proceso." onReintentar={() => proceso.mutate()} />
    );
  }

  const p = proceso.data;
  const presentacion = PRESENTACION_PROCESO[p.estado];

  async function exportar() {
    setDescargando(true);
    try {
      const blob = await descargarCoberturaProcesoAction(p.id);
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `cobertura-${p.nombre.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "proceso"}.xlsx`;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      URL.revokeObjectURL(url);
      toast.success("Cobertura exportada.");
    } catch {
      toast.error("No se pudo exportar la cobertura.");
    } finally {
      setDescargando(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div>
        <Button asChild variant="ghost" className="mb-2 -ml-2 min-h-11">
          <Link href="/personal/bienestar/procesos">
            <ArrowLeft aria-hidden /> Procesos
          </Link>
        </Button>
        <PageHeader
          titulo={p.nombre}
          descripcion={p.descripcion || "Seguimiento de la cobertura del proceso."}
          accion={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={exportar}
                disabled={descargando}
              >
                {descargando ? (
                  <Loader2 aria-hidden className="animate-spin" />
                ) : (
                  <Download aria-hidden />
                )}
                Exportar XLSX
              </Button>
              <Button asChild variant="outline" className="min-h-11">
                <Link href={`/personal/bienestar/solicitudes?proceso=${p.id}`}>
                  <ListChecks aria-hidden /> Ver solicitudes
                </Link>
              </Button>
            </div>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <StatusBadge
          texto={presentacion.texto}
          tono={presentacion.tono}
          icono={presentacion.icono}
        />
        <p className="text-base text-muted-foreground">
          {formatearFecha(p.fecha_apertura)} → {formatearFecha(p.fecha_cierre)}
        </p>
        {p.prorrogas.vigentes > 0 && p.prorrogas.hasta ? (
          <StatusBadge
            texto={`Prorrogado hasta ${formatearFecha(p.prorrogas.hasta)}`}
            tono="warning"
          />
        ) : null}
        <p className="text-base text-muted-foreground">
          Alcance estimado: {p.total_alcance || "—"}
        </p>
      </div>
      {p.estado === "ANULADO" && p.motivo_anulacion ? (
        <p className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-base text-danger">
          <strong>Proceso anulado:</strong> {p.motivo_anulacion}
        </p>
      ) : null}
      <p className="rounded-xl border border-info/30 bg-info-soft px-4 py-3 text-base text-info">
        La cobertura es para seguimiento: la actualización no bloquea trámites ni marca
        incumplimiento al trabajador.
      </p>

      {cobertura.isLoading ? (
        <VistaCargando mensaje="Cargando cobertura…" onReintentar={() => cobertura.mutate()} />
      ) : null}
      {cobertura.error || !cobertura.data ? null : <ResumenCobertura datos={cobertura.data} />}

      <section className="rounded-xl border bg-card p-4">
        <h2 className="text-base font-semibold">Avisos configurados</h2>
        <ul className="mt-2 grid gap-1.5 text-base text-muted-foreground sm:grid-cols-2">
          <li>Al abrir: {p.notificar_al_abrir ? "correo + notificación" : "solo notificación"}</li>
          <li>
            Recordatorios:{" "}
            {p.notificar_recordatorios ? "correo + notificación" : "solo notificación"}
          </li>
          <li>
            Prórrogas: {p.notificar_prorrogas ? "correo + notificación" : "solo notificación"}
          </li>
          <li>
            Al cerrar: {p.notificar_al_cerrar ? "correo + notificación" : "solo notificación"}
          </li>
        </ul>
      </section>
    </div>
  );
}

function ResumenCobertura({ datos }: { datos: CoberturaProcesoDTO }) {
  const entradas = Object.entries(datos.por_estado).filter(([, total]) => total > 0);
  return (
    <section className="flex flex-col gap-4">
      <dl aria-label="Cobertura por estado" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border bg-card p-4">
          <dt className="text-sm font-medium text-muted-foreground">Total solicitudes</dt>
          <dd className="mt-1 text-2xl font-semibold">{datos.total}</dd>
        </div>
        {entradas.map(([estado, total]) => (
          <div key={estado} className="rounded-xl border bg-card p-4">
            <dt className="text-sm font-medium text-muted-foreground">
              {ETIQUETAS_ESTADO[estado] ??
                PRESENTACION_ESTADO[estado as keyof typeof PRESENTACION_ESTADO]?.texto ??
                estado}
            </dt>
            <dd className="mt-1 text-2xl font-semibold">{total}</dd>
          </div>
        ))}
      </dl>

      <div className="rounded-xl border bg-card p-4">
        <h2 className="text-base font-semibold">Por dependencia</h2>
        {datos.por_dependencia.length === 0 ? (
          <VistaVacia
            titulo="Sin datos"
            descripcion="Todavía no hay solicitudes asociadas al proceso."
          />
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {datos.por_dependencia.map((fila) => {
              const porcentaje = datos.total > 0 ? Math.round((fila.total / datos.total) * 100) : 0;
              return (
                <li key={fila.dependencia} className="grid grid-cols-[1fr_auto] items-center gap-2">
                  <div>
                    <p className="text-sm font-medium">{fila.dependencia}</p>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${porcentaje}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-sm tabular-nums text-muted-foreground">{fila.total}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
