"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, FileCheck2, History, Info, ListChecks } from "lucide-react";
import PageLayout from "@/components/layout/page-layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ItemBarraAcciones } from "@/modules/captacion/domain/barra-acciones";
import { bloqueosVisibles } from "@/modules/captacion/domain/bloqueos";
import { AvisoBloqueos } from "@/modules/captacion/ui/components/aviso-bloqueos";
import { BarraAcciones } from "@/modules/captacion/ui/components/barra-acciones";
import { DialogoMotivo } from "@/modules/captacion/ui/components/dialogo-motivo";
import { DialogoConfirmacion } from "@/shared/ui/components/dialogo-confirmacion";
import { VistaCargando, VistaError } from "@/shared/ui/components/vista-estados";
import {
  ESTADO_EDITABLE_PRESUPUESTO,
  motivoDeEntrada,
  pasosGuia,
  type DetalleArea,
  type FiltrosVacantes,
} from "../../domain/solicitud";
import {
  declararConstanciaAction,
  descargarConstanciaPresupuestoAction,
  descargarPuntoCuentaPresupuestoAction,
  liberarReservaAction,
  listarVacantesAction,
  obtenerSolicitudAction,
  reservarPuestoAction,
  transicionarSolicitudAction,
} from "../../infrastructure/actions/presupuesto-actions";
import { EncabezadoSolicitud } from "../components/encabezado-solicitud";
import { GuiaPasos } from "../components/guia-pasos";
import { HistorialSolicitud } from "../components/historial-solicitud";
import { ResumenPropuesta } from "../components/resumen-propuesta";
import { SeccionDisponibilidad } from "../components/seccion-disponibilidad";
import { SeccionPuesto } from "../components/seccion-puesto";
import { PuntoCuentaEmitido } from "../components/seccion-punto-cuenta";

async function cargar(id: string): Promise<DetalleArea> {
  const r = await obtenerSolicitudAction(id);
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

function aviso(tipo: "exito" | "error", mensaje: string) {
  if (tipo === "exito") toast.success(mensaje);
  else toast.error(mensaje);
}

export function DetalleSolicitudView({ expedienteId }: { expedienteId: string }) {
  const {
    data: detalle,
    error,
    isLoading,
    mutate,
  } = useSWR(["presupuesto-solicitud", expedienteId], () => cargar(expedienteId), {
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
      const r = await transicionarSolicitudAction(expedienteId, { destino: item.destino, motivo });
      if (!r.ok) {
        setErrorAccion(r.error);
        return;
      }
      await mutate(r.data, { revalidate: false });
      toast.success(`Solicitud actualizada: «${item.etiqueta}».`);
      cerrarAccion();
    });
  }

  /** Aplica el detalle devuelto por el servidor tras reservar, liberar o declarar. */
  async function aplicar(
    r: Awaited<ReturnType<typeof reservarPuestoAction>>,
  ): Promise<string | null> {
    if (!r.ok) return r.error;
    await mutate(r.data, { revalidate: false });
    return null;
  }

  const editable = detalle?.expediente.estado === ESTADO_EDITABLE_PRESUPUESTO;
  const pasos = detalle ? pasosGuia(detalle) : [];
  const siguiente = pasos.find((p) => p.estado !== "hecho");

  return (
    <PageLayout
      title={detalle ? `Solicitud ${detalle.expediente.numero}` : "Solicitud"}
      description="Reserve el puesto, declare la disponibilidad y emita el Punto de Cuenta."
      migas={
        <Link
          href="/presupuesto/solicitudes"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> Volver a Solicitudes de Presupuesto
        </Link>
      }
    >
      <div className="flex flex-col gap-5 pb-32 sm:pb-0">
        {isLoading ? (
          <VistaCargando mensaje="Cargando la solicitud…" />
        ) : error || !detalle ? (
          <VistaError
            mensaje={error instanceof Error ? error.message : "No fue posible cargar la solicitud."}
            onReintentar={() => void mutate()}
          />
        ) : (
          <>
            <EncabezadoSolicitud detalle={detalle} />

            <AvisoDeEstado detalle={detalle} />
            <AvisoBloqueos bloqueos={bloqueosVisibles(detalle.acciones)} />

            <Tabs defaultValue="tramite" className="gap-4">
              <TabsList className="w-full justify-start group-data-[orientation=horizontal]/tabs:h-auto sm:w-fit">
                <TabsTrigger
                  value="tramite"
                  className="min-h-10 flex-1 whitespace-nowrap px-3 sm:flex-none"
                >
                  <ListChecks aria-hidden /> Trámite
                </TabsTrigger>
                <TabsTrigger
                  value="historial"
                  className="min-h-10 flex-1 whitespace-nowrap px-3 sm:flex-none"
                >
                  <History aria-hidden /> Historial
                </TabsTrigger>
              </TabsList>
              <TabsContent value="tramite" className="flex flex-col gap-5">
                <ResumenPropuesta detalle={detalle} />

                <section
                  aria-label="Siguiente paso"
                  className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Siguiente paso
                      </p>
                      {siguiente ? (
                        <>
                          <h3 className="text-base font-semibold">
                            Paso {siguiente.numero}: {siguiente.titulo}
                          </h3>
                          <p className="text-sm text-muted-foreground">{siguiente.descripcion}</p>
                        </>
                      ) : (
                        <>
                          <h3 className="flex items-center gap-2 text-base font-semibold">
                            <CheckCircle2 className="size-4 text-success" aria-hidden /> Trámite
                            completo
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            Los tres pasos de Presupuesto están hechos. Revise el Punto de Cuenta o
                            el historial.
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  <BarraAcciones
                    acciones={detalle.acciones}
                    ocupado={pendiente}
                    causaEnAviso
                    onElegir={(item) => {
                      setErrorAccion(null);
                      setActiva(item);
                    }}
                  />
                </section>

                <GuiaPasos pasos={pasos} />

                <SeccionPuesto
                  claveCache={`presupuesto-${expedienteId}`}
                  reserva={detalle.reserva}
                  propuesta={{
                    cargoId: detalle.expediente.propuesta.cargoId,
                    cargoEspecificoId: detalle.expediente.propuesta.cargoEspecificoId,
                    tipoNominaId: detalle.expediente.propuesta.tipoNominaId,
                    dependenciaId: detalle.expediente.propuesta.dependenciaId,
                    direccionGeneralId: detalle.expediente.propuesta.direccionGeneralId,
                    direccionLineaId: detalle.expediente.propuesta.direccionLineaId,
                    coordinacionId: detalle.expediente.propuesta.coordinacionId,
                  }}
                  coincidePropuesta={detalle.coincidePropuesta}
                  puedeEditar={editable && detalle.capacidades.puedeReservar}
                  cargarVacantes={(f: FiltrosVacantes) => listarVacantesAction(expedienteId, f)}
                  onReservar={async (puestoId, motivo) => {
                    const e = await aplicar(
                      await reservarPuestoAction(expedienteId, puestoId, motivo),
                    );
                    if (!e) toast.success("Puesto reservado.");
                    return e;
                  }}
                  onLiberar={async () => {
                    const e = await aplicar(await liberarReservaAction(expedienteId));
                    if (!e) toast.success("Reserva liberada.");
                    return e;
                  }}
                />
                <SeccionDisponibilidad
                  constancia={detalle.constancia}
                  puedeDeclarar={editable && detalle.capacidades.puedeDeclararDisponibilidad}
                  onDeclarar={async (form) => {
                    const r = await declararConstanciaAction(expedienteId, form);
                    if (r.ok) await mutate(r.data, { revalidate: false });
                    return r;
                  }}
                  onDescargar={() =>
                    descargarConstanciaPresupuestoAction(expedienteId, detalle.expediente.numero)
                  }
                  onAviso={aviso}
                />
                <section
                  className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:p-5"
                  aria-labelledby="titulo-punto-cuenta"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Paso 3
                    </p>
                    <h3
                      id="titulo-punto-cuenta"
                      className="flex items-center gap-2 text-lg font-semibold"
                    >
                      <FileCheck2 className="size-5 text-primary" aria-hidden /> Emitir Punto de
                      Cuenta
                    </h3>
                  </div>
                  {detalle.puntoCuenta ? (
                    <PuntoCuentaEmitido
                      puntoCuenta={detalle.puntoCuenta}
                      onDescargar={() =>
                        descargarPuntoCuentaPresupuestoAction(
                          expedienteId,
                          detalle.puntoCuenta?.numero ?? "",
                        )
                      }
                      onAviso={aviso}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground" data-testid="sin-punto-cuenta">
                      Aún no se ha emitido. Cuando el puesto esté reservado y la disponibilidad
                      declarada, use «Emitir Punto de Cuenta» para enviarlo a la Dirección General.
                    </p>
                  )}
                </section>
              </TabsContent>
              <TabsContent value="historial">
                <HistorialSolicitud historial={detalle.historial} />
              </TabsContent>
            </Tabs>

            {activa?.modo === "motivo" ? (
              <DialogoMotivo
                titulo={activa.etiqueta}
                descripcion="Este motivo quedará en el historial del expediente y lo verá Captación."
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
                activa?.destino === "EN_DIRECCION_GENERAL"
                  ? `Se generará el Punto de Cuenta y el expediente ${detalle?.expediente.numero ?? ""} pasará a la Dirección General para su decisión.`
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
              {activa?.destino === "EN_DIRECCION_GENERAL" ? (
                <p className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
                  Verifique que el puesto reservado y la constancia estén correctos antes de
                  continuar.
                </p>
              ) : null}
            </DialogoConfirmacion>
          </>
        )}
      </div>
    </PageLayout>
  );
}

/** Texto que explica por qué no hay trámite pendiente cuando el expediente no está EN_PRESUPUESTO. */
function AvisoDeEstado({ detalle }: { detalle: DetalleArea }) {
  const estado = detalle.expediente.estado;
  if (estado === ESTADO_EDITABLE_PRESUPUESTO) return null;
  const motivo = motivoDeEntrada(detalle.historial, estado);
  const texto =
    estado === "DIFERIDO_PRESUPUESTO"
      ? "Esta solicitud está diferida. Cuando se libere la partida, use «Retomar» para continuar el trámite."
      : estado === "EN_CORRECCION_CARGO"
        ? "Esta solicitud se devolvió a Captación para corregir el cargo o la oficina."
        : estado === "EN_DIRECCION_GENERAL"
          ? "El Punto de Cuenta ya fue emitido y espera la decisión de la Dirección General."
          : "Esta solicitud ya no está en Presupuesto: solo puede consultarla.";
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-xl border border-info/40 bg-info-soft p-4 text-sm"
      data-testid="aviso-estado"
    >
      <Info className="mt-0.5 size-5 shrink-0 text-info" aria-hidden />
      <div className="min-w-0">
        <p className="font-medium">{texto}</p>
        {motivo ? <p className="mt-1 break-words text-muted-foreground">Motivo: {motivo}</p> : null}
      </div>
    </div>
  );
}
