"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  ArrowRight,
  CalendarRange,
  ClipboardCheck,
  FileCheck2,
  Settings2,
  UserRoundSearch,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useSession } from "next-auth/react";

import PageLayout from "@/components/layout/page-layout";
import { Button } from "@/components/ui/button";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { RUTA_PROCESO_INGRESO } from "@/shared/lib/administracion-sistema";
import { PERMISOS_POSTULACION, PERMISOS_VER_PERIODOS } from "@/shared/lib/permisos-postulacion";
import { VistaCargando } from "@/shared/ui/components/vista-estados";
import { listarPeriodosAction } from "@/modules/captacion/infrastructure/actions/periodos-actions";
import { contarExpedientesAction } from "@/modules/captacion/infrastructure/actions/captacion-actions";
import { contarSolicitudesAction } from "@/modules/presupuesto/infrastructure/actions/presupuesto-actions";
import { contarIngresosAction } from "@/modules/direccion/infrastructure/actions/direccion-actions";

interface Etapa {
  id: string;
  titulo: string;
  descripcion: string;
  href: string;
  cta: string;
  icono: LucideIcon;
  permisos: readonly string[];
  /** Texto cuando el conteo no está disponible. */
  sinConteo: string;
}

const ETAPAS: Etapa[] = [
  {
    id: "periodos",
    titulo: "Períodos de captación",
    descripcion: "Convocatorias abiertas, cargos convocados, requisitos y documentos.",
    href: "/captacion/periodos",
    cta: "Ir a períodos",
    icono: CalendarRange,
    permisos: PERMISOS_VER_PERIODOS,
    sinConteo: "Abra los períodos",
  },
  {
    id: "postulantes",
    titulo: "Postulantes",
    descripcion: "Expedientes por revisar, en corrección o ya en Presupuesto.",
    href: "/captacion/expedientes",
    cta: "Ir a postulantes",
    icono: UserRoundSearch,
    permisos: [PERMISOS_POSTULACION.verBandeja],
    sinConteo: "Abra la bandeja",
  },
  {
    id: "presupuesto",
    titulo: "Solicitudes de Presupuesto",
    descripcion: "Reserve el puesto, declare la disponibilidad y emita el Punto de Cuenta.",
    href: "/presupuesto/solicitudes",
    cta: "Ir a Presupuesto",
    icono: Wallet,
    permisos: [PERMISOS_POSTULACION.verSolicitudes],
    sinConteo: "Abra las solicitudes",
  },
  {
    id: "direccion",
    titulo: "Aprobación de ingresos",
    descripcion: "Revise el Punto de Cuenta y apruebe o rechace el ingreso.",
    href: "/direccion/ingresos",
    cta: "Ir a Dirección",
    icono: FileCheck2,
    permisos: [PERMISOS_POSTULACION.verIngresos],
    sinConteo: "Abra los ingresos",
  },
];

function puedeEtapa(permisos: string[] | undefined, etapa: Etapa): boolean {
  return etapa.permisos.some((codigo) => tienePermiso(permisos, codigo));
}

function useConteos(permisos: string[] | undefined) {
  const puedePeriodos = PERMISOS_VER_PERIODOS.some((codigo) => tienePermiso(permisos, codigo));
  const puedePostulantes = tienePermiso(permisos, PERMISOS_POSTULACION.verBandeja);
  const puedePresupuesto = tienePermiso(permisos, PERMISOS_POSTULACION.verSolicitudes);
  const puedeDireccion = tienePermiso(permisos, PERMISOS_POSTULACION.verIngresos);

  const { data, isLoading } = useSWR(
    ["resumen-ingreso-conteos", puedePeriodos, puedePostulantes, puedePresupuesto, puedeDireccion],
    async () => {
      const [periodos, postulantes, presupuesto, direccion] = await Promise.all([
        puedePeriodos
          ? listarPeriodosAction({ estado: "ABIERTO", limit: 1 })
          : Promise.resolve(null),
        puedePostulantes
          ? contarExpedientesAction(["ENVIADO_CAPTACION", "EN_REVISION_FINAL"])
          : Promise.resolve(null),
        puedePresupuesto ? contarSolicitudesAction(["EN_PRESUPUESTO"]) : Promise.resolve(null),
        puedeDireccion ? contarIngresosAction([], "pendientes") : Promise.resolve(null),
      ]);
      return {
        periodos: periodos?.ok ? periodos.data.total : null,
        postulantes: postulantes?.ok ? postulantes.data : null,
        presupuesto: presupuesto?.ok ? presupuesto.data : null,
        direccion: direccion?.ok ? direccion.data : null,
      };
    },
    { revalidateOnFocus: true, refreshInterval: 60_000 },
  );
  return { data, isLoading };
}

function textoConteo(etapa: Etapa, valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return etapa.sinConteo;
  if (etapa.id === "periodos")
    return `${valor} ${valor === 1 ? "período abierto" : "períodos abiertos"}`;
  if (etapa.id === "postulantes")
    return `${valor} ${valor === 1 ? "postulante por revisar" : "postulantes por revisar"}`;
  if (etapa.id === "presupuesto")
    return `${valor} ${valor === 1 ? "solicitud por atender" : "solicitudes por atender"}`;
  return `${valor} ${valor === 1 ? "ingreso por decidir" : "ingresos por decidir"}`;
}

/** Punto de partida del flujo: mapa de etapas, tareas del perfil y accesos directos. */
export function ResumenIngresoView() {
  const { data: session, status } = useSession();
  const permisos = session?.user?.permisos;
  const { data: conteos, isLoading } = useConteos(permisos);
  const etapasVisibles = ETAPAS.filter((e) => puedeEtapa(permisos, e));
  const puedeConfigurar = tienePermiso(permisos, "configuracion.editar");

  if (status === "loading") {
    return (
      <PageLayout
        title="Ingreso de personal"
        description="Cargando el estado del ingreso de personal…"
      >
        <VistaCargando mensaje="Cargando el resumen de ingreso…" />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Ingreso de personal"
      description="Siga el recorrido de un postulante desde la convocatoria hasta la aprobación del ingreso. Elija la etapa en la que necesita trabajar."
    >
      {etapasVisibles.length === 0 ? (
        <p className="rounded-xl border border-border/70 bg-card p-6 text-sm text-muted-foreground">
          Su perfil no tiene acceso a ninguna etapa del ingreso de personal.
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <section
            aria-label="Etapas del ingreso"
            className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Recorrido del ingreso</h2>
                <p className="text-sm text-muted-foreground">
                  De la convocatoria a la aprobación: cada etapa muestra lo que espera su atención.
                </p>
              </div>
              {puedeConfigurar ? (
                <Button asChild variant="ghost" size="sm">
                  <Link href={RUTA_PROCESO_INGRESO}>
                    <Settings2 aria-hidden /> Configurar reglas del proceso
                  </Link>
                </Button>
              ) : null}
            </div>
            <ol className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-stretch">
              {ETAPAS.map((etapa, i) => {
                const visible = puedeEtapa(permisos, etapa);
                const Icono = etapa.icono;
                const valor = contenidoDe(etapa.id, conteos);
                return (
                  <li key={etapa.id} className="flex min-w-0 flex-1 items-center gap-2">
                    <div
                      className={
                        visible
                          ? "flex h-full min-w-0 flex-1 flex-col gap-1 rounded-xl border border-primary/25 bg-primary/5 p-3"
                          : "flex h-full min-w-0 flex-1 flex-col gap-1 rounded-xl border border-dashed border-border bg-muted/20 p-3 text-muted-foreground"
                      }
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Icono className="size-3.5" aria-hidden />
                        </span>
                        {etapa.titulo}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {visible
                          ? isLoading
                            ? "Cargando…"
                            : textoConteo(etapa, valor)
                          : "Sin acceso para este perfil"}
                      </span>
                    </div>
                    {i < ETAPAS.length - 1 ? (
                      <ArrowRight
                        className="hidden size-4 shrink-0 text-muted-foreground lg:block"
                        aria-hidden
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-label="Accesos por etapa" className="flex flex-col gap-4">
            <div>
              <h2 className="text-base font-semibold">¿Dónde desea trabajar?</h2>
              <p className="text-sm text-muted-foreground">
                Solo se muestran las etapas habilitadas para su perfil.
              </p>
            </div>
            {isLoading && etapasVisibles.length > 0 ? (
              <VistaCargando mensaje="Cargando el estado del ingreso…" />
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {etapasVisibles.map((etapa) => {
                  const Icono = etapa.icono;
                  const valor = contenidoDe(etapa.id, conteos);
                  const pendientes = typeof valor === "number" && valor > 0;
                  return (
                    <li
                      key={etapa.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-border/70 bg-card p-4 shadow-sm transition-colors hover:border-primary/40 sm:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Icono className="size-5" aria-hidden />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold">{etapa.titulo}</h3>
                          <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
                            {etapa.descripcion}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span
                          className={
                            pendientes
                              ? "rounded-full border border-warning/40 bg-warning-soft px-3 py-1 text-xs font-semibold text-warning"
                              : "text-xs text-muted-foreground"
                          }
                        >
                          {isLoading ? "Cargando…" : textoConteo(etapa, valor)}
                        </span>
                        <Button asChild>
                          <Link href={etapa.href}>
                            {etapa.cta} <ArrowRight aria-hidden />
                          </Link>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ClipboardCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Las acciones disponibles de cada expediente dependen del estado y de los permisos de su
            perfil.
          </p>
        </div>
      )}
    </PageLayout>
  );
}

function contenidoDe(
  id: string,
  conteos:
    | {
        periodos: number | null;
        postulantes: number | null;
        presupuesto: number | null;
        direccion: number | null;
      }
    | undefined,
): number | null {
  if (!conteos) return null;
  if (id === "periodos") return conteos.periodos;
  if (id === "postulantes") return conteos.postulantes;
  if (id === "presupuesto") return conteos.presupuesto;
  return conteos.direccion;
}
