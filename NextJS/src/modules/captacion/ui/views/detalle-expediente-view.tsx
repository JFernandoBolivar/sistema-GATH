"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import useSWR from "swr";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Camera,
  ClipboardCheck,
  FileText,
  History,
  KeyRound,
  Loader2,
  Mail,
  MapPinned,
  Stethoscope,
  UserRound,
  Undo2,
} from "lucide-react";

import PageLayout from "@/components/layout/page-layout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { LineaTiempo } from "@/shared/ui/components/linea-tiempo";
import { DialogoConfirmacion } from "@/shared/ui/components/dialogo-confirmacion";
import { DialogoVacantes } from "@/modules/presupuesto/ui/components/dialogo-vacantes";
import type { FiltrosVacantes } from "@/modules/presupuesto/domain/solicitud";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { bloqueosVisibles, type PestanaDetalle } from "../../domain/bloqueos";
import { sinJerga } from "../../domain/jerga";
import { AvisoReingresoPasivo, InsigniaReingresoPasivo } from "../components/reingreso-pasivo";
import type { ItemBarraAcciones } from "../../domain/barra-acciones";
import {
  describirEstado,
  nombreCargoPropuesta,
  nombreOficinaPropuesta,
  type CredencialEmitida,
  type DatosPropuesta,
  type DetalleExpediente,
  type ResultadoAccion,
} from "../../domain/expediente";
import type { ResultadoContratacion } from "../../domain/contratacion";
import {
  ENTREGA_CORREO,
  ENTREGA_PERSONA,
  entregaEfectiva,
  type TipoEntrega,
} from "../../domain/entrega";
import { formatearFechaHora, nombreCompleto } from "../../domain/formato";
import { motivoDeEntrada } from "../../domain/motivo-entrada";
import { esFlujoCorto } from "../../domain/ingreso-corto";
import { hitosDeHistorial } from "../historial-hitos";
import { ESTADOS_PSICOFISICO_EDITABLE } from "../../domain/psicofisico";
import { PERMISOS_POSTULACION } from "@/shared/lib/permisos-postulacion";
import {
  adjuntarPdfFirmadoCaptacionAction,
  contratarPostulanteAction,
  descargarInformePsicofisicoAction,
  descargarPuntoCuentaCaptacionAction,
  descargarPuntoCuentaFirmadoCaptacionAction,
  enviarEnlaceActivacionAction,
  generarPuntoCuentaCaptacionAction,
  liberarReservaCaptacionAction,
  listarVacantesCaptacionAction,
  obtenerExpedienteAction,
  registrarContactoAction,
  registrarPsicofisicoAction,
  registrarAprobacionCaptacionAction,
  reponerCredencialAction,
  reservarPuestoCaptacionAction,
  transicionarExpedienteAction,
} from "../../infrastructure/actions/captacion-actions";
import { AvisoBloqueos } from "../components/aviso-bloqueos";
import { BannerContacto } from "../components/banner-contacto";
import { BarraAcciones } from "../components/barra-acciones";
import { DialogoContratar, PanelExitoContratacion } from "../components/panel-contratacion";
import { SeccionDocumentosExpediente } from "../components/seccion-documentos";
import { SeccionFotoExpediente } from "../components/seccion-foto-expediente";
import { SeccionVentana2 } from "../components/seccion-ventana2";
import { DialogoAdjuntarFirmado } from "../components/dialogo-adjuntar-firmado";
import { DialogoAprobacion } from "../components/dialogo-aprobacion";
import { DialogoMotivo } from "../components/dialogo-motivo";
import { IndicadorEtapasExpediente } from "../components/indicador-etapas-expediente";
import { SeccionIngresoCorto } from "../components/seccion-ingreso-corto";
import { DialogoPropuesta } from "../components/dialogo-propuesta";
import { InsigniaEstado } from "../components/insignia-estado";
import { PanelCredencial } from "../components/panel-credencial";
import { SelectorEntrega } from "../components/selector-entrega";
import { SeccionDatos } from "../components/seccion-datos";
import { SeccionCargosExpediente } from "../components/seccion-cargos-expediente";
import { SeccionOnboarding } from "../components/seccion-onboarding";
import { SeccionVerificacionDocumental } from "../components/seccion-verificacion-documental";
import { SeccionPsicofisico } from "../components/seccion-psicofisico";

const PERMISO_PSICOFISICO = PERMISOS_POSTULACION.registrarPsicofisico;
const PERMISO_CREDENCIAL = PERMISOS_POSTULACION.crearPostulante;
/** Reabrir los datos complementarios emiten un acceso nuevo: ahí se elige cómo entregarlo. */
const DESTINO_REABRE_COMPLEMENTARIOS = "CONSOLIDANDO";
const ETIQUETA_ENLACE: Record<string, string> = {
  PENDIENTE: "esperando que lo use",
  USADO: "ya usado",
  VENCIDO: "vencido",
  ANULADO: "anulado por uno nuevo",
  BLOQUEADO: "bloqueado por intentos fallidos",
};

async function cargar(id: string): Promise<DetalleExpediente> {
  const r = await obtenerExpedienteAction(id);
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

/** Solo con un plazo abierto para el postulante hay credencial que reponer (el backend lo exige igual). */
const ESTADOS_CON_PLAZO_ABIERTO: ReadonlySet<string> = new Set([
  "PRE_REGISTRADO",
  "EN_CAPTURA",
  "EN_CORRECCION_DATOS",
  "CONSOLIDANDO",
]);

function PuntoPendiente() {
  return <span className="ml-1 size-2 rounded-full bg-warning" role="img" aria-label="Pendiente" />;
}

function DatoResumen({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </dt>
      <dd className="break-words font-medium">{valor}</dd>
    </div>
  );
}

export function DetalleExpedienteView({ expedienteId }: { expedienteId: string }) {
  const { data: session } = useSession();
  const permisos = session?.user?.permisos;
  const {
    data: detalle,
    error,
    isLoading,
    mutate,
  } = useSWR(["captacion-expediente", expedienteId], () => cargar(expedienteId), {
    revalidateOnFocus: false,
  });

  const [pestana, setPestana] = useState<PestanaDetalle>("resumen");
  const refPestanas = useRef<HTMLDivElement>(null);
  const [activa, setActiva] = useState<ItemBarraAcciones | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const [confirmaReposicion, setConfirmaReposicion] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [entrega, setEntrega] = useState<TipoEntrega>(ENTREGA_PERSONA);
  const [credencial, setCredencial] = useState<{
    datos: CredencialEmitida;
    titulo: string;
    descripcion: string;
  } | null>(null);
  const [errorContacto, setErrorContacto] = useState<string | null>(null);
  const [contratando, setContratando] = useState(false);
  const [errorContratar, setErrorContratar] = useState<string | null>(null);
  const [contratacion, setContratacion] = useState<ResultadoContratacion | null>(null);
  // Flujo sin Presupuesto y/o sin Dirección General: cada acción abre su panel.
  const [eligiendoPuesto, setEligiendoPuesto] = useState(false);
  const [confirmaLiberar, setConfirmaLiberar] = useState(false);
  const [confirmaGenerar, setConfirmaGenerar] = useState(false);
  const [aprobando, setAprobando] = useState(false);
  const [adjuntando, setAdjuntando] = useState(false);
  const [errorFlujo, setErrorFlujo] = useState<string | null>(null);
  const ahora = new Date();

  useEffect(() => {
    // En teléfono la pestaña activa debe quedar a la vista aunque se cambie desde un enlace.
    refPestanas.current
      ?.querySelector('[data-state="active"]')
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pestana]);

  function cerrarAccion() {
    setActiva(null);
    setErrorAccion(null);
    setEntrega(ENTREGA_PERSONA);
  }

  function abrirAcceso(paraReenviar: boolean) {
    setReenviando(paraReenviar);
    setEntrega(paraReenviar ? ENTREGA_CORREO : ENTREGA_PERSONA);
    setConfirmaReposicion(true);
  }

  function ejecutar(item: ItemBarraAcciones, motivo?: string, datos?: DatosPropuesta) {
    setErrorAccion(null);
    iniciar(async () => {
      const r = await transicionarExpedienteAction(expedienteId, {
        destino: item.destino,
        motivo,
        datos,
        entrega:
          item.destino === DESTINO_REABRE_COMPLEMENTARIOS
            ? entregaEfectiva(entrega, detalle?.postulante.correo)
            : undefined,
      });
      if (!r.ok) {
        setErrorAccion(r.error);
        return;
      }
      await mutate(r.data.detalle, { revalidate: false });
      toast.success(`Expediente actualizado: «${sinJerga(item.etiqueta)}».`);
      cerrarAccion();
      // Reabrir los datos complementarios u observar faltantes emite una contraseña temporal nueva: se muestra UNA vez.
      if (r.data.credencial) {
        const porCorreo = r.data.credencial.enlace !== null;
        setCredencial({
          datos: r.data.credencial,
          titulo: porCorreo
            ? "Enlace de acceso enviado"
            : "Credencial de los datos complementarios",
          descripcion: porCorreo
            ? "La contraseña temporal anterior dejó de servir: la persona creará la suya con el enlace."
            : "Entregue esta contraseña temporal al postulante: es la nueva y la anterior dejó de servir.",
        });
      }
    });
  }

  /** Aplica el detalle que devuelve el servidor tras una acción del flujo corto y lleva a la sección del resultado. */
  async function aplicarFlujo(
    r: ResultadoAccion<DetalleExpediente>,
    exito: string,
  ): Promise<string | null> {
    if (!r.ok) return r.error;
    await mutate(r.data, { revalidate: false });
    toast.success(exito);
    setPestana("incorporacion");
    return null;
  }

  function cerrarFlujo() {
    setConfirmaLiberar(false);
    setConfirmaGenerar(false);
    setAprobando(false);
    setAdjuntando(false);
    setErrorFlujo(null);
  }

  /** Ejecuta una acción del flujo corto; si falla deja el diálogo abierto con el motivo. */
  function ejecutarFlujo(accion: () => Promise<ResultadoAccion<DetalleExpediente>>, exito: string) {
    setErrorFlujo(null);
    iniciar(async () => {
      const e = await aplicarFlujo(await accion(), exito);
      if (e) setErrorFlujo(e);
      else cerrarFlujo();
    });
  }

  function elegirAccion(item: ItemBarraAcciones) {
    setErrorAccion(null);
    setErrorFlujo(null);
    switch (item.modo) {
      case "contratacion":
        setErrorContratar(null);
        setContratando(true);
        return;
      case "reservar":
        setEligiendoPuesto(true);
        return;
      case "liberar":
        setConfirmaLiberar(true);
        return;
      case "generar_punto_cuenta":
        setConfirmaGenerar(true);
        return;
      case "aprobacion":
        setAprobando(true);
        return;
      case "adjuntar_firmado":
        setAdjuntando(true);
        return;
      default:
        setActiva(item);
    }
  }

  function reponer() {
    setConfirmaReposicion(false);
    const porCorreo = entregaEfectiva(entrega, detalle?.postulante.correo) === ENTREGA_CORREO;
    iniciar(async () => {
      const r = porCorreo
        ? await enviarEnlaceActivacionAction(expedienteId)
        : await reponerCredencialAction(expedienteId);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setCredencial(
        porCorreo
          ? {
              datos: r.data,
              titulo: "Enlace de acceso enviado",
              descripcion: "El enlace anterior y la contraseña temporal previa dejaron de servir.",
            }
          : {
              datos: r.data,
              titulo: "Credencial repuesta",
              descripcion: "Entregue la nueva contraseña temporal al postulante.",
            },
      );
      if (porCorreo) await mutate();
    });
  }

  function registrarContacto(nota: string) {
    setErrorContacto(null);
    iniciar(async () => {
      const r = await registrarContactoAction(expedienteId, nota);
      if (!r.ok) {
        setErrorContacto(r.error);
        return;
      }
      await mutate(r.data, { revalidate: false });
      toast.success("Contacto registrado.");
    });
  }

  function contratar() {
    setErrorContratar(null);
    iniciar(async () => {
      const r = await contratarPostulanteAction(expedienteId);
      if (!r.ok) {
        setErrorContratar(r.error);
        return;
      }
      setContratando(false);
      setContratacion(r.data);
      await mutate();
    });
  }

  const tieneVentana2 =
    !!detalle &&
    (detalle.datosVentana2Legible !== null ||
      detalle.foto.tiene ||
      detalle.expediente.ventana === 2);
  const bloqueos = detalle ? bloqueosVisibles(detalle.acciones) : [];
  const pestanasPendientes = new Set(
    bloqueos.map((b) => b.pestana).filter((p): p is PestanaDetalle => p !== null),
  );
  const conSeccionIngreso =
    !!detalle &&
    (esFlujoCorto(detalle.flujo) || detalle.reserva !== null || detalle.puntoCuenta !== null);
  const titulo = detalle ? nombreCompleto(detalle.postulante) : "Expediente";
  const descripcion = detalle
    ? `Expediente ${detalle.expediente.numero} · C.I. ${detalle.postulante.cedula}`
    : "Cargando el expediente del postulante…";
  const etapaDatos =
    detalle?.expediente.ventana === 1
      ? "Datos iniciales"
      : detalle?.expediente.ventana === 2
        ? "Datos complementarios"
        : "Sin plazo activo";

  return (
    <PageLayout
      title={titulo}
      description={descripcion}
      migas={
        <Link
          href="/captacion/expedientes"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> Volver a Postulantes
        </Link>
      }
    >
      <div className="flex flex-col gap-5 pb-32 sm:pb-0">
        {isLoading ? (
          <VistaCargando mensaje="Cargando el expediente…" />
        ) : error || !detalle ? (
          <VistaError
            mensaje={
              error instanceof Error ? error.message : "No fue posible cargar el expediente."
            }
            onReintentar={() => void mutate()}
          />
        ) : (
          <>
            <section
              className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
              aria-label="Ficha del expediente"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <dl className="grid flex-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                  <DatoResumen
                    etiqueta="Expediente"
                    valor={<span className="font-mono">{detalle.expediente.numero}</span>}
                  />
                  <DatoResumen
                    etiqueta="Apertura"
                    valor={formatearFechaHora(detalle.expediente.fechaApertura)}
                  />
                  <DatoResumen etiqueta="Etapa de datos" valor={etapaDatos} />
                </dl>
                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  <InsigniaEstado estado={detalle.expediente.estado} />
                  <div className="flex flex-wrap gap-1.5">
                    {detalle.expediente.esReingreso ? (
                      <span className="rounded-full border border-info/40 bg-info-soft px-2.5 py-0.5 text-xs font-semibold text-info">
                        Reingreso
                      </span>
                    ) : null}
                    {detalle.postulante.esPasivo ? <InsigniaReingresoPasivo /> : null}
                  </div>
                </div>
              </div>
              {detalle.postulante.esPasivo ? (
                <div className="mt-3">
                  <AvisoReingresoPasivo opcion={detalle.flujo.reingresoPasivo} />
                </div>
              ) : null}
              {detalle.enlaceActivacion ? (
                <p
                  className="mt-3 border-t pt-3 text-sm text-muted-foreground"
                  data-testid="estado-enlace"
                >
                  Último enlace de acceso: enviado a{" "}
                  <strong className="break-all font-mono text-foreground">
                    {detalle.enlaceActivacion.enviadoA}
                  </strong>
                  {detalle.enlaceActivacion.enviadoEl
                    ? ` el ${formatearFechaHora(detalle.enlaceActivacion.enviadoEl)}`
                    : ""}
                  {detalle.enlaceActivacion.venceEl
                    ? `, vence el ${formatearFechaHora(detalle.enlaceActivacion.venceEl)}`
                    : ""}
                  {" — "}
                  {ETIQUETA_ENLACE[detalle.enlaceActivacion.estado] ??
                    detalle.enlaceActivacion.estado}
                  {detalle.enlaceActivacion.usadoEl
                    ? ` (${formatearFechaHora(detalle.enlaceActivacion.usadoEl)})`
                    : ""}
                  .
                </p>
              ) : null}
            </section>

            {contratacion ? (
              <PanelExitoContratacion
                resultado={contratacion}
                nombre={nombreCompleto(detalle.postulante)}
                onCerrar={() => setContratacion(null)}
              />
            ) : null}

            <IndicadorEtapasExpediente detalle={detalle} />

            <AvisoBloqueos bloqueos={bloqueos} onIrAPestana={setPestana} />

            {detalle.expediente.estado === "EN_CORRECCION_CARGO" ? (
              <div
                role="note"
                className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm shadow-sm"
                data-testid="aviso-correccion-cargo"
              >
                <Undo2 className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
                <div className="min-w-0">
                  <p className="font-semibold">
                    Presupuesto devolvió este expediente para corregir el cargo o la oficina.
                  </p>
                  {motivoDeEntrada(detalle.historial, "EN_CORRECCION_CARGO") ? (
                    <p className="mt-1 break-words">
                      Motivo: {motivoDeEntrada(detalle.historial, "EN_CORRECCION_CARGO")}
                    </p>
                  ) : null}
                  <p className="mt-1 text-muted-foreground">
                    Use «Reabrir hacia Presupuesto» para enviarlo de nuevo con la propuesta
                    corregida.
                  </p>
                </div>
              </div>
            ) : null}

            <BannerContacto
              contacto={detalle.expediente}
              ahora={ahora}
              pendiente={pendiente}
              error={errorContacto}
              onRegistrar={registrarContacto}
              onCerrarError={() => setErrorContacto(null)}
            />

            <section
              aria-label="Siguiente paso"
              className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                    Siguiente paso
                  </p>
                  <h3 className="text-base font-semibold">
                    Acciones disponibles para este expediente
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Las acciones habilitadas dependen del estado del expediente y de los permisos de
                    su perfil.
                  </p>
                </div>
              </div>
              <BarraAcciones
                acciones={detalle.acciones}
                ocupado={pendiente}
                causaEnAviso
                onElegir={elegirAccion}
              />
              {tienePermiso(permisos, PERMISO_CREDENCIAL) &&
              ESTADOS_CON_PLAZO_ABIERTO.has(detalle.expediente.estado) ? (
                <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Acceso del postulante
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => abrirAcceso(false)}
                    disabled={pendiente}
                  >
                    {pendiente && !activa ? (
                      <Loader2 className="animate-spin" aria-hidden />
                    ) : (
                      <KeyRound aria-hidden />
                    )}
                    Reponer credencial
                  </Button>
                  {detalle.enlaceActivacion ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => abrirAcceso(true)}
                      disabled={pendiente}
                    >
                      <Mail aria-hidden />
                      Reenviar enlace
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </section>

            <Tabs
              value={pestana}
              onValueChange={(v) => setPestana(v as PestanaDetalle)}
              className="gap-4"
            >
              <div className="relative">
                <div
                  ref={refPestanas}
                  className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  <TabsList className="h-auto w-max min-w-full justify-start gap-1 rounded-xl border bg-muted/30 p-1 group-data-[orientation=horizontal]/tabs:h-auto sm:min-w-0">
                    <TabsTrigger
                      value="resumen"
                      className="min-h-10 whitespace-nowrap rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                    >
                      <UserRound aria-hidden /> Resumen
                    </TabsTrigger>
                    <TabsTrigger
                      value="postulacion"
                      className="min-h-10 whitespace-nowrap rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                    >
                      <ClipboardCheck aria-hidden /> Postulación
                      {pestanasPendientes.has("postulacion") ? <PuntoPendiente /> : null}
                    </TabsTrigger>
                    <TabsTrigger
                      value="documentos"
                      className="min-h-10 whitespace-nowrap rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                    >
                      <FileText aria-hidden /> Documentos
                      {pestanasPendientes.has("documentos") ? <PuntoPendiente /> : null}
                    </TabsTrigger>
                    <TabsTrigger
                      value="incorporacion"
                      className="min-h-10 whitespace-nowrap rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                    >
                      <MapPinned aria-hidden /> Incorporación
                      {pestanasPendientes.has("incorporacion") ? <PuntoPendiente /> : null}
                    </TabsTrigger>
                    <TabsTrigger
                      value="historial"
                      className="min-h-10 whitespace-nowrap rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                    >
                      <History aria-hidden /> Historial
                    </TabsTrigger>
                  </TabsList>
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-muted/30 to-transparent sm:hidden"
                  aria-hidden
                />
              </div>

              <TabsContent value="resumen" className="flex flex-col gap-4">
                <SeccionDatos detalle={detalle} />
              </TabsContent>

              <TabsContent value="postulacion" className="flex flex-col gap-6">
                <SeccionCargosExpediente expedienteId={expedienteId} />
                <section className="flex flex-col gap-3" aria-label="Datos complementarios">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                      <ClipboardCheck className="size-4 text-primary" aria-hidden /> Datos
                      complementarios
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Información que completa el postulante después de la aprobación del ingreso.
                    </p>
                  </div>
                  {tieneVentana2 ? (
                    <SeccionVentana2 detalle={detalle} />
                  ) : (
                    <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
                      Aún no hay datos complementarios: se habilitan cuando el ingreso es aprobado.
                    </p>
                  )}
                </section>
                <section className="flex flex-col gap-3" aria-label="Foto del postulante">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                      <Camera className="size-4 text-primary" aria-hidden /> Foto
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Fotografía del postulante para su expediente y credencial.
                    </p>
                  </div>
                  <SeccionFotoExpediente foto={detalle.foto} />
                </section>
              </TabsContent>

              <TabsContent value="documentos" className="flex flex-col gap-6">
                <SeccionDocumentosExpediente expedienteId={expedienteId} />
                <SeccionVerificacionDocumental expedienteId={expedienteId} />
              </TabsContent>

              <TabsContent value="incorporacion" className="flex flex-col gap-6">
                {conSeccionIngreso ? (
                  <SeccionIngresoCorto
                    detalle={detalle}
                    onDescargarPuntoCuenta={() =>
                      descargarPuntoCuentaCaptacionAction(
                        expedienteId,
                        detalle.puntoCuenta?.numero ?? "",
                      )
                    }
                    onDescargarFirmado={() =>
                      descargarPuntoCuentaFirmadoCaptacionAction(
                        expedienteId,
                        detalle.puntoCuenta?.numero ?? "",
                      )
                    }
                    onAviso={(tipo, mensaje) =>
                      tipo === "exito" ? toast.success(mensaje) : toast.error(mensaje)
                    }
                  />
                ) : null}
                <section className="flex flex-col gap-3" aria-label="Resultado psicofísico">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                      <Stethoscope className="size-4 text-primary" aria-hidden /> Resultado
                      psicofísico
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Registre el concepto del test y, si lo tiene, adjunte el informe firmado.
                      Queda en el expediente.
                    </p>
                  </div>
                  <SeccionPsicofisico
                    psicofisico={detalle.psicofisico}
                    puedeRegistrar={
                      tienePermiso(permisos, PERMISO_PSICOFISICO) &&
                      ESTADOS_PSICOFISICO_EDITABLE.has(detalle.expediente.estado)
                    }
                    motivoSinEdicion={
                      !tienePermiso(permisos, PERMISO_PSICOFISICO)
                        ? "Su perfil no permite registrar el resultado psicofísico."
                        : `El resultado ya no se puede modificar: el expediente está «${describirEstado(detalle.expediente.estado).etiqueta}».`
                    }
                    onRegistrar={(form) => registrarPsicofisicoAction(expedienteId, form)}
                    onDescargarInforme={() => descargarInformePsicofisicoAction(expedienteId)}
                    onRegistrado={() => void mutate()}
                    onAviso={(tipo, mensaje) =>
                      tipo === "exito" ? toast.success(mensaje) : toast.error(mensaje)
                    }
                  />
                </section>
                <SeccionOnboarding expedienteId={expedienteId} />
              </TabsContent>

              <TabsContent value="historial">
                <section className="rounded-xl border bg-card p-4 sm:p-5">
                  <h3 className="mb-4 text-lg font-semibold">Historial del expediente</h3>
                  {detalle.historial.length === 0 ? (
                    <VistaVacia
                      titulo="Sin movimientos"
                      descripcion="Aún no hay cambios de estado registrados."
                    />
                  ) : (
                    <LineaTiempo
                      etiqueta="Historial de estados"
                      hitos={hitosDeHistorial(detalle.historial)}
                    />
                  )}
                </section>
              </TabsContent>
            </Tabs>

            {activa?.modo === "motivo" ? (
              <DialogoMotivo
                titulo={activa.etiqueta}
                descripcion="Este motivo quedará en el historial del expediente."
                etiquetaConfirmar={activa.etiqueta}
                peligro={activa.variante === "peligro"}
                pendiente={pendiente}
                error={errorAccion}
                onConfirmar={(motivo) => ejecutar(activa, motivo)}
                onCancelar={cerrarAccion}
              >
                {activa.destino === DESTINO_REABRE_COMPLEMENTARIOS ? (
                  <SelectorEntrega
                    valor={entrega}
                    onCambio={setEntrega}
                    correo={detalle.postulante.correo}
                    disabled={pendiente}
                  />
                ) : null}
              </DialogoMotivo>
            ) : null}
            {activa?.modo === "propuesta" ? (
              <DialogoPropuesta
                titulo={activa.etiqueta}
                etiquetaConfirmar={activa.etiqueta}
                inicial={detalle.expediente.propuesta}
                pendiente={pendiente}
                error={errorAccion}
                onConfirmar={(datos) => ejecutar(activa, undefined, datos)}
                onCancelar={cerrarAccion}
              />
            ) : null}
            {eligiendoPuesto ? (
              <DialogoVacantes
                claveCache={`captacion-${expedienteId}`}
                sinPropuesta={
                  !nombreCargoPropuesta(detalle.expediente.propuesta) &&
                  !nombreOficinaPropuesta(detalle.expediente.propuesta)
                }
                titulo={
                  detalle.reserva?.vigente ? "Cambiar el puesto reservado" : "Reservar puesto"
                }
                propuesta={{
                  cargoId: detalle.expediente.propuesta.cargoId,
                  cargoEspecificoId: detalle.expediente.propuesta.cargoEspecificoId,
                  tipoNominaId: detalle.expediente.propuesta.tipoNominaId,
                  dependenciaId: detalle.expediente.propuesta.dependenciaId,
                  direccionGeneralId: detalle.expediente.propuesta.direccionGeneralId,
                  direccionLineaId: detalle.expediente.propuesta.direccionLineaId,
                  coordinacionId: detalle.expediente.propuesta.coordinacionId,
                }}
                cargar={(f: FiltrosVacantes) => listarVacantesCaptacionAction(expedienteId, f)}
                onReservar={async (puestoId, motivo) => {
                  const e = await aplicarFlujo(
                    await reservarPuestoCaptacionAction(expedienteId, puestoId, motivo),
                    "Puesto reservado.",
                  );
                  if (!e) setEligiendoPuesto(false);
                  return e;
                }}
                onCerrar={() => setEligiendoPuesto(false)}
              />
            ) : null}
            {aprobando ? (
              <DialogoAprobacion
                numeroPuntoCuenta={detalle.puntoCuenta?.numero}
                pendiente={pendiente}
                error={errorFlujo}
                onConfirmar={(form) =>
                  ejecutarFlujo(
                    () => registrarAprobacionCaptacionAction(expedienteId, form),
                    "Aprobación registrada: el expediente quedó aprobado.",
                  )
                }
                onCancelar={cerrarFlujo}
              />
            ) : null}
            {adjuntando ? (
              <DialogoAdjuntarFirmado
                pendiente={pendiente}
                error={errorFlujo}
                onConfirmar={(form) =>
                  ejecutarFlujo(
                    () => adjuntarPdfFirmadoCaptacionAction(expedienteId, form),
                    "PDF firmado adjuntado.",
                  )
                }
                onCancelar={cerrarFlujo}
              />
            ) : null}
            <DialogoConfirmacion
              abierto={confirmaLiberar}
              titulo="Liberar la reserva"
              descripcion={`El puesto ${detalle.reserva?.puesto?.codigo ?? ""} volverá a estar disponible y deberá reservar otro antes de generar el Punto de Cuenta.`}
              etiquetaConfirmar="Liberar puesto"
              peligro
              pendiente={pendiente}
              error={errorFlujo}
              onConfirmar={() =>
                ejecutarFlujo(
                  () => liberarReservaCaptacionAction(expedienteId),
                  "Reserva liberada.",
                )
              }
              onCancelar={cerrarFlujo}
            />
            <DialogoConfirmacion
              abierto={confirmaGenerar}
              titulo="Generar el Punto de Cuenta"
              descripcion={
                detalle.flujo.requiereDireccionGeneral
                  ? `Se generará el Punto de Cuenta para el puesto ${detalle.reserva?.puesto?.codigo ?? "reservado"} y el expediente ${detalle.expediente.numero} pasará a la Dirección General para su decisión. Después no se podrá cambiar ni liberar el puesto reservado.`
                  : `Se generará el Punto de Cuenta para el puesto ${detalle.reserva?.puesto?.codigo ?? "reservado"}: podrá descargarlo, imprimirlo y firmarlo. Después no se podrá cambiar ni liberar el puesto reservado.`
              }
              etiquetaConfirmar="Generar Punto de Cuenta"
              pendiente={pendiente}
              error={errorFlujo}
              onConfirmar={() =>
                ejecutarFlujo(
                  () => generarPuntoCuentaCaptacionAction(expedienteId),
                  "Punto de Cuenta generado.",
                )
              }
              onCancelar={cerrarFlujo}
            />
            <DialogoContratar
              abierto={contratando}
              pendiente={pendiente}
              error={errorContratar}
              nombre={nombreCompleto(detalle.postulante)}
              onConfirmar={contratar}
              onCancelar={() => setContratando(false)}
            />
            <DialogoConfirmacion
              abierto={activa?.modo === "directa"}
              titulo={activa?.etiqueta ?? ""}
              descripcion={`¿Confirma que desea aplicar esta acción al expediente ${detalle.expediente.numero}?`}
              etiquetaConfirmar={activa?.etiqueta ?? "Confirmar"}
              peligro={activa?.variante === "peligro"}
              pendiente={pendiente}
              error={errorAccion}
              onConfirmar={() => {
                if (activa) ejecutar(activa);
              }}
              onCancelar={cerrarAccion}
            >
              {activa?.destino === DESTINO_REABRE_COMPLEMENTARIOS ? (
                <SelectorEntrega
                  valor={entrega}
                  onCambio={setEntrega}
                  correo={detalle.postulante.correo}
                  disabled={pendiente}
                />
              ) : null}
            </DialogoConfirmacion>
          </>
        )}

        <DialogoConfirmacion
          abierto={confirmaReposicion}
          titulo={reenviando ? "Reenviar el enlace de acceso" : "Reponer la credencial"}
          descripcion={
            entregaEfectiva(entrega, detalle?.postulante.correo) === ENTREGA_CORREO
              ? "Se enviará un enlace nuevo al correo del postulante. El enlace anterior, la contraseña temporal previa y las sesiones abiertas dejarán de funcionar."
              : "Se generará una contraseña temporal nueva. La anterior, el enlace pendiente y las sesiones abiertas del postulante dejarán de funcionar."
          }
          etiquetaConfirmar={
            entregaEfectiva(entrega, detalle?.postulante.correo) === ENTREGA_CORREO
              ? "Enviar enlace"
              : "Reponer credencial"
          }
          onConfirmar={reponer}
          onCancelar={() => setConfirmaReposicion(false)}
        >
          {detalle ? (
            <SelectorEntrega
              valor={entrega}
              onCambio={setEntrega}
              correo={detalle.postulante.correo}
            />
          ) : null}
        </DialogoConfirmacion>

        <Dialog open={credencial !== null} onOpenChange={() => undefined}>
          <DialogContent
            className="sm:max-w-xl"
            showCloseButton={false}
            onEscapeKeyDown={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>{credencial?.titulo ?? "Credencial"}</DialogTitle>
              <DialogDescription>{credencial?.descripcion ?? ""}</DialogDescription>
            </DialogHeader>
            {credencial ? (
              <PanelCredencial
                credencial={credencial.datos}
                onEntendido={() => setCredencial(null)}
              />
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </PageLayout>
  );
}
