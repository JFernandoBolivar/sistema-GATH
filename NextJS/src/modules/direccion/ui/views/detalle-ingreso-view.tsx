"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowLeft, FileCheck2, History, Info, ScrollText, Wallet } from "lucide-react";

import PageLayout from "@/components/layout/page-layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ItemBarraAcciones } from "@/modules/captacion/domain/barra-acciones";
import { DialogoConfirmacion } from "@/shared/ui/components/dialogo-confirmacion";
import { DialogoMotivo } from "@/modules/captacion/ui/components/dialogo-motivo";
import type { DetalleArea } from "@/modules/presupuesto/domain/solicitud";
import { EncabezadoSolicitud } from "@/modules/presupuesto/ui/components/encabezado-solicitud";
import { HistorialSolicitud } from "@/modules/presupuesto/ui/components/historial-solicitud";
import { ResumenPropuesta } from "@/modules/presupuesto/ui/components/resumen-propuesta";
import { ConstanciaDeclarada } from "@/modules/presupuesto/ui/components/seccion-constancia-lectura";
import { PuntoCuentaEmitido } from "@/modules/presupuesto/ui/components/seccion-punto-cuenta";
import { VistaCargando, VistaError } from "@/shared/ui/components/vista-estados";
import { DESTINO_APROBAR } from "../../domain/ingreso";
import {
  decidirIngresoAction,
  descargarConstanciaDireccionAction,
  descargarPuntoCuentaDireccionAction,
  obtenerIngresoAction,
} from "../../infrastructure/actions/direccion-actions";
import { PanelDecision } from "../components/panel-decision";
import { ResumenDecision } from "../components/resumen-decision";

async function cargar(id: string): Promise<DetalleArea> {
  const r = await obtenerIngresoAction(id);
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

function aviso(tipo: "exito" | "error", mensaje: string) {
  if (tipo === "exito") toast.success(mensaje);
  else toast.error(mensaje);
}

export function DetalleIngresoView({ expedienteId }: { expedienteId: string }) {
  const {
    data: detalle,
    error,
    isLoading,
    mutate,
  } = useSWR(["direccion-ingreso", expedienteId], () => cargar(expedienteId), {
    revalidateOnFocus: false,
  });
  const [activa, setActiva] = useState<ItemBarraAcciones | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function cerrarAccion() {
    setActiva(null);
    setErrorAccion(null);
  }

  function ejecutar(item: ItemBarraAcciones, motivo?: string) {
    setErrorAccion(null);
    iniciar(async () => {
      const r = await decidirIngresoAction(expedienteId, { destino: item.destino, motivo });
      if (!r.ok) {
        setErrorAccion(r.error);
        return;
      }
      await mutate(r.data, { revalidate: false });
      toast.success(
        item.destino === DESTINO_APROBAR
          ? "Ingreso aprobado por Dirección General."
          : "Ingreso rechazado.",
      );
      cerrarAccion();
    });
  }

  const estado = detalle?.expediente.estado;
  const enDecision = estado === "EN_DIRECCION_GENERAL";
  const decidido =
    Boolean(detalle?.puntoCuenta && detalle.puntoCuenta.estado !== "EMITIDO") ||
    estado === "APROBADO" ||
    estado === "RECHAZADO_DIRECCION";

  return (
    <PageLayout
      title={detalle ? `Ingreso ${detalle.expediente.numero}` : "Ingreso"}
      description="Revise el Punto de Cuenta y la plaza reservada, y decida si aprueba o rechaza el ingreso."
      migas={
        <Link
          href="/direccion/ingresos"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> Volver a Aprobación de ingresos
        </Link>
      }
    >
      <div className="flex flex-col gap-5 pb-32 sm:pb-0">
        {isLoading ? (
          <VistaCargando mensaje="Cargando el ingreso…" />
        ) : error || !detalle ? (
          <VistaError
            mensaje={error instanceof Error ? error.message : "No fue posible cargar el ingreso."}
            onReintentar={() => void mutate()}
          />
        ) : (
          <>
            <EncabezadoSolicitud detalle={detalle} />
            <ResumenDecision detalle={detalle} />

            <Tabs defaultValue="resumen" className="gap-4">
              <TabsList className="w-full justify-start group-data-[orientation=horizontal]/tabs:h-auto sm:w-fit">
                <TabsTrigger
                  value="resumen"
                  className="min-h-10 flex-1 whitespace-nowrap px-3 sm:flex-none"
                >
                  <ScrollText aria-hidden /> Resumen
                </TabsTrigger>
                <TabsTrigger
                  value="historial"
                  className="min-h-10 flex-1 whitespace-nowrap px-3 sm:flex-none"
                >
                  <History aria-hidden /> Historial
                </TabsTrigger>
              </TabsList>
              <TabsContent value="resumen" className="flex flex-col gap-5">
                <section
                  className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:p-5"
                  aria-labelledby="titulo-pc"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Evidencia principal
                    </p>
                    <h3 id="titulo-pc" className="flex items-center gap-2 text-lg font-semibold">
                      <FileCheck2 className="size-5 text-primary" aria-hidden /> Punto de Cuenta
                    </h3>
                  </div>
                  {detalle.puntoCuenta ? (
                    <PuntoCuentaEmitido
                      conAbrir
                      etiquetaAbrir="Ver / Imprimir PDF"
                      puntoCuenta={detalle.puntoCuenta}
                      onDescargar={() =>
                        descargarPuntoCuentaDireccionAction(
                          expedienteId,
                          detalle.puntoCuenta?.numero ?? "",
                        )
                      }
                      onAviso={aviso}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Este ingreso no tiene Punto de Cuenta emitido.
                    </p>
                  )}
                </section>

                <ResumenPropuesta detalle={detalle} mostrarDecision />

                <section
                  className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:p-5"
                  aria-labelledby="titulo-const-dg"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Respaldo
                    </p>
                    <h3
                      id="titulo-const-dg"
                      className="flex items-center gap-2 text-lg font-semibold"
                    >
                      <Wallet className="size-5 text-primary" aria-hidden /> Disponibilidad
                      presupuestaria
                    </h3>
                  </div>
                  {detalle.constancia ? (
                    <ConstanciaDeclarada
                      constancia={detalle.constancia}
                      onDescargar={() =>
                        descargarConstanciaDireccionAction(expedienteId, detalle.expediente.numero)
                      }
                      onAviso={aviso}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">No hay constancia registrada.</p>
                  )}
                </section>

                {enDecision ? (
                  <section
                    aria-label="Decisión de Dirección General"
                    className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 shadow-sm sm:p-5 max-sm:sticky max-sm:bottom-0 max-sm:z-30"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Su decisión
                      </p>
                      <h3 className="text-lg font-semibold">Aprobar o rechazar el ingreso</h3>
                      <p className="text-sm text-muted-foreground">
                        Al aprobar se firma el Punto de Cuenta y el ingreso queda aprobado. Si
                        rechaza, indique el motivo; la reserva se libera.
                      </p>
                    </div>
                    <PanelDecision
                      acciones={detalle.acciones}
                      ocupado={pendiente}
                      mensajeSinAcciones="Su perfil no tiene permiso para aprobar o rechazar este ingreso."
                      onElegir={(item) => {
                        setErrorAccion(null);
                        setActiva(item);
                      }}
                    />
                  </section>
                ) : decidido ? (
                  <p className="flex items-start gap-2 rounded-xl border border-info/40 bg-info-soft p-4 text-sm text-info">
                    <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                    Este ingreso ya fue decidido. Consulte el resultado arriba o el historial del
                    expediente para ver el detalle.
                  </p>
                ) : null}
              </TabsContent>
              <TabsContent value="historial">
                <HistorialSolicitud historial={detalle.historial} />
              </TabsContent>
            </Tabs>

            {activa?.modo === "motivo" ? (
              <DialogoMotivo
                titulo={activa.etiqueta}
                descripcion="Este motivo quedará en el historial y Presupuesto y Captación lo verán."
                etiquetaConfirmar={activa.etiqueta}
                peligro={activa.variante === "peligro"}
                pendiente={pendiente}
                error={errorAccion}
                onConfirmar={(motivo) => ejecutar(activa, motivo)}
                onCancelar={cerrarAccion}
              />
            ) : null}
            <DialogoConfirmacion
              abierto={activa?.modo === "directa"}
              titulo={activa?.etiqueta ?? ""}
              descripcion={
                activa?.destino === DESTINO_APROBAR
                  ? `Se firmará el Punto de Cuenta ${detalle?.puntoCuenta?.numero ?? ""} y el ingreso del expediente ${detalle?.expediente.numero ?? ""} quedará aprobado.`
                  : `¿Confirma que desea aplicar esta acción al expediente ${detalle?.expediente.numero ?? ""}?`
              }
              etiquetaConfirmar={activa?.etiqueta ?? "Confirmar"}
              pendiente={pendiente}
              error={errorAccion}
              onConfirmar={() => {
                if (activa) ejecutar(activa);
              }}
              onCancelar={cerrarAccion}
            >
              {activa?.destino === DESTINO_APROBAR && detalle ? (
                <dl className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Postulante</dt>
                    <dd className="font-semibold">
                      {detalle.postulante.nombres} {detalle.postulante.apellidos}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Expediente</dt>
                    <dd className="font-mono font-semibold">{detalle.expediente.numero}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Plaza reservada</dt>
                    <dd className="font-semibold">
                      {detalle.reserva?.puesto?.codigo ?? detalle.puesto?.codigo ?? "—"}
                      {detalle.reserva?.puesto?.cargo.nombre || detalle.puesto?.cargo.nombre
                        ? ` · ${detalle.reserva?.puesto?.cargo.nombre ?? detalle.puesto?.cargo.nombre}`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Punto de Cuenta</dt>
                    <dd className="font-mono font-semibold">
                      {detalle.puntoCuenta?.numero ?? "—"}
                    </dd>
                  </div>
                </dl>
              ) : null}
            </DialogoConfirmacion>
          </>
        )}
      </div>
    </PageLayout>
  );
}
