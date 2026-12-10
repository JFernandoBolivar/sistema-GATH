"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { ChevronLeft, ChevronRight, ListFilter, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarraFiltros, type FiltroActivoChip } from "@/shared/ui/components/barra-filtros";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Combobox } from "@/shared/ui/components/combobox";
import { Label } from "@/shared/ui/components/label";
import { PageHeader } from "@/shared/ui/components/page-header";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { TablaDesplegable } from "@/shared/ui/components/tabla-desplegable";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { useDebouncedValor } from "@/shared/hooks/use-debounced-valor";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { etiquetaClaveCampo } from "../../domain/value-objects/campos-seccion";
import { LIMITE_BANDEJA } from "../../application/use-cases/gestionar-solicitud-bienestar";
import { listarBandejaAction } from "../../infrastructure/actions/solicitudes-actions";
import { listarProcesosAction } from "../../infrastructure/actions/procesos-actions";
import { OPCIONES_FILTRO_ESTADO, PRESENTACION_ESTADO } from "../estado-solicitud-ui";
import { formatearFechaHora } from "../formato-solicitud";

/** Bandeja de Bienestar Social: solicitudes de actualización con filtros y paginación. */
export default function BandejaSolicitudesPage() {
  const searchParams = useSearchParams();
  const { data: sesion } = useSession();
  const puedeGestionarProcesos = tienePermiso(
    sesion?.user.permisos,
    "bienestar.gestionar_procesos_actualizacion",
  );
  const [estado, setEstado] = useState("");
  const [proceso, setProceso] = useState(searchParams.get("proceso") ?? "");
  const [cedulaTexto, setCedulaTexto] = useState("");
  const [offset, setOffset] = useState(0);
  const cedula = useDebouncedValor(cedulaTexto, 350);

  const procesos = useSWR("bandeja-procesos", async () => {
    const res = await listarProcesosAction({ limit: 50, offset: 0 });
    return res.ok ? res.datos.results : [];
  });

  const { data, error, isLoading, mutate } = useSWR(
    ["bandeja-bienestar", estado, proceso, cedula, offset],
    async () => {
      const res = await listarBandejaAction({
        estado,
        proceso,
        cedula,
        limit: LIMITE_BANDEJA,
        offset,
      });
      if (!res.ok) throw new Error(res.mensaje);
      return res.datos;
    },
    { keepPreviousData: true },
  );

  const total = data?.count ?? 0;
  const desde = total === 0 ? 0 : offset + 1;
  const hasta = Math.min(offset + LIMITE_BANDEJA, total);
  const resumen = data?.resumen;
  const indicadores = resumen
    ? [
        {
          etiqueta: "Total",
          valor: resumen.total,
          clase: "text-foreground",
          punto: "bg-primary",
          destacado: true,
        },
        {
          etiqueta: "Pendientes",
          valor: resumen.pendientes,
          clase: "text-amber-700",
          punto: "bg-amber-500",
          destacado: false,
        },
        {
          etiqueta: "En revisión",
          valor: resumen.enRevision,
          clase: "text-blue-700",
          punto: "bg-blue-500",
          destacado: false,
        },
        {
          etiqueta: "Aprobadas",
          valor: resumen.aprobadas,
          clase: "text-emerald-700",
          punto: "bg-emerald-500",
          destacado: false,
        },
        {
          etiqueta: "Rechazadas",
          valor: resumen.rechazadas,
          clase: "text-red-700",
          punto: "bg-red-500",
          destacado: false,
        },
        {
          etiqueta: "Vencidas",
          valor: resumen.expiradas,
          clase: "text-slate-600",
          punto: "bg-slate-400",
          destacado: false,
        },
      ]
    : [];

  const nombreProceso = (procesos.data ?? []).find((p) => p.id === proceso)?.nombre;
  const chips: FiltroActivoChip[] = [];
  if (cedula) {
    chips.push({
      id: "cedula",
      label: "Cédula",
      valorLegible: cedula,
      onRemover: () => {
        setCedulaTexto("");
        setOffset(0);
      },
    });
  }
  if (proceso) {
    chips.push({
      id: "proceso",
      label: "Proceso",
      valorLegible: nombreProceso ?? "Seleccionado",
      onRemover: () => {
        setProceso("");
        setOffset(0);
      },
    });
  }
  if (estado) {
    chips.push({
      id: "estado",
      label: "Estado",
      valorLegible: OPCIONES_FILTRO_ESTADO.find((o) => o.valor === estado)?.texto ?? estado,
      onRemover: () => {
        setEstado("");
        setOffset(0);
      },
    });
  }
  const hayFiltros = chips.length > 0;

  function limpiar() {
    setEstado("");
    setProceso("");
    setCedulaTexto("");
    setOffset(0);
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PageHeader
        titulo="Solicitudes de actualización de datos"
        descripcion="Revise, habilite plazos y decida las solicitudes de los trabajadores."
        accion={
          puedeGestionarProcesos ? (
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/personal/bienestar/procesos">
                <Workflow aria-hidden /> Procesos de actualización
              </Link>
            </Button>
          ) : undefined
        }
      />

      {indicadores.length > 0 ? (
        <dl
          aria-label="Indicadores de solicitudes"
          className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-xl border border-border/70 bg-card px-5 py-4 shadow-sm sm:grid-cols-3 lg:grid-cols-6"
        >
          {indicadores.map((item) => (
            <div key={item.etiqueta}>
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <span className={`size-2 shrink-0 rounded-full ${item.punto}`} aria-hidden />
                {item.etiqueta}
              </dt>
              <dd
                className={`mt-1.5 font-semibold leading-none tabular-nums ${item.clase} ${
                  item.destacado ? "text-3xl" : "text-2xl"
                }`}
              >
                {item.valor}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <BarraFiltros
        busqueda={cedulaTexto}
        onBusquedaChange={(valor) => {
          setCedulaTexto(valor.replace(/\D/g, "").slice(0, 15));
          setOffset(0);
        }}
        placeholderBusqueda="Buscar por cédula del trabajador…"
        inputMode="numeric"
        totalResultados={data?.count}
        etiquetaResultados={data?.count === 1 ? "solicitud" : "solicitudes"}
        hayFiltrosActivos={hayFiltros}
        onLimpiarFiltros={limpiar}
        chipsActivos={chips}
        tituloFiltrosMovil="Filtros de solicitudes"
        titulo="Filtrar solicitudes"
        descripcion="Por cédula, proceso o estado. Los filtros se aplican al instante."
        icono={ListFilter}
        columnasEscritorio={2}
      >
        <div className="space-y-1.5">
          <Label htmlFor="filtro-proceso">Proceso</Label>
          <Combobox
            id="filtro-proceso"
            options={[
              { value: "", label: "Todos los procesos" },
              ...(procesos.data ?? []).map((p) => ({ value: p.id, label: p.nombre })),
            ]}
            value={proceso}
            onChange={(valor) => {
              setProceso(valor);
              setOffset(0);
            }}
            placeholder="Todos los procesos"
            searchPlaceholder="Buscar proceso…"
            emptyText="No hay procesos que coincidan."
            className="h-11 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-estado">Estado</Label>
          <Combobox
            id="filtro-estado"
            options={OPCIONES_FILTRO_ESTADO.map((o) => ({
              value: o.valor,
              label: o.texto,
            }))}
            value={estado}
            onChange={(valor) => {
              setEstado(valor);
              setOffset(0);
            }}
            placeholder="Todos los estados"
            searchPlaceholder="Buscar estado…"
            emptyText="No hay estados que coincidan."
            className="h-11 text-sm"
          />
        </div>
      </BarraFiltros>

      <Card className="border-border/60 shadow-sm">
        <CardHeader className="border-b bg-muted/20 pb-3">
          <CardTitle className="text-base font-semibold">Solicitudes ({total})</CardTitle>
          <CardDescription className="text-xs">
            Abra una solicitud para revisar los cambios, habilitar plazos o decidir.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && !data ? (
            <div className="p-8">
              <VistaCargando mensaje="Cargando solicitudes…" onReintentar={() => mutate()} />
            </div>
          ) : null}
          {error ? (
            <div className="p-8">
              <VistaError
                mensaje="No se pudo cargar la bandeja de solicitudes."
                onReintentar={() => mutate()}
              />
            </div>
          ) : null}
          {data && data.results.length === 0 ? (
            <div className="p-8">
              <VistaVacia
                titulo="No hay solicitudes"
                descripcion="Ninguna solicitud coincide con los filtros elegidos."
              />
            </div>
          ) : null}
          {data && data.results.length > 0 ? (
            <TablaDesplegable etiqueta="Solicitudes de actualización de datos">
              <table className="w-full min-w-[640px] text-left text-base">
                <caption className="sr-only">Solicitudes de actualización de datos</caption>
                <thead className="border-b bg-muted text-sm">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Cédula
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Campos solicitados
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Solicitada
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Estado
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      <span className="sr-only">Acción</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((s) => {
                    const p = PRESENTACION_ESTADO[s.estado];
                    return (
                      <tr key={s.id} className="border-b last:border-0 hover:bg-muted/40">
                        <td className="px-4 py-3 font-medium">{s.cedula}</td>
                        <td className="px-4 py-3">
                          {s.camposSolicitados.map(etiquetaClaveCampo).join(", ")}
                        </td>
                        <td className="px-4 py-3">{formatearFechaHora(s.fechaSolicitud)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge texto={p.texto} tono={p.tono} icono={p.icono} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/personal/bienestar/solicitudes/${s.id}`}
                              aria-label={`Abrir la solicitud de ${s.cedula}`}
                            >
                              Abrir <ChevronRight aria-hidden />
                            </Link>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TablaDesplegable>
          ) : null}
        </CardContent>
      </Card>

      {data && data.results.length > 0 ? (
        <nav
          aria-label="Paginación de la bandeja"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p role="status" className="text-base text-muted-foreground">
            Mostrando {desde} a {hasta} de {total}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - LIMITE_BANDEJA))}
            >
              <ChevronLeft aria-hidden /> Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={offset + LIMITE_BANDEJA >= total}
              onClick={() => setOffset(offset + LIMITE_BANDEJA)}
            >
              Siguiente <ChevronRight aria-hidden />
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
