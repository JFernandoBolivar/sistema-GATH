"use client";

/**
 * Panel gráfico de reportes (activos o pasivos).
 *
 * Reutiliza el endpoint de conteo del backend (`tipo_reporte=conteo`) a través
 * de una Server Action y presenta KPIs, un gráfico principal, la distribución
 * por sexo y la tabla exacta. Toda la agregación ocurre en el servidor; esta
 * capa solo deriva Top N, porcentajes y formato.
 */
import { BarChart3, Download, Layers, Loader2, TrendingUp, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { PERMISO_REPORTES } from "../../domain/value-objects/permisos-reportes";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { Button } from "@/shared/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  dimensionPorClave,
  type ClaveDimension,
  type TipoGrafico,
} from "../../application/catalogos/dimensiones-reporte";
import type { ReporteGraficoDTO } from "../../application/dtos/reporte-dto";
import { getReporteGraficoAction } from "../../infrastructure/actions/reportes-actions";
import type { FiltrosGraficoTipo } from "../schema/schema-filtros-graficos";
import {
  construirDatosGrafico,
  formatearNumero,
  formatearPorcentaje,
} from "./chart-data";
import { ConstructorGrafico } from "./constructor-grafico";
import { FiltrosPanel } from "./filtros-panel";
import { GraficoBarras } from "./grafico-barras";
import { GraficoDona } from "./grafico-dona";
import { KpiReporte } from "./kpi-reporte";
import { cargarMarcaPdf } from "./marca-pdf";
import { descargarReporteGraficosPdf } from "./reporte-pdf";
import { TablaDetalleGrafico } from "./tabla-detalle-grafico";

const TOP_INICIAL = 15;
const TOP_DONA = 7;

export function PanelGraficosPage({
  condicion,
}: {
  condicion: "activo" | "pasivo";
}) {
  const { data: session, status } = useSession();
  const permisos = session?.user?.permisos;
  const puedeVer = tienePermiso(permisos, PERMISO_REPORTES.ver);
  const puedeEstadisticas = tienePermiso(permisos, PERMISO_REPORTES.estadisticas);

  const [filtros, setFiltros] = useState<FiltrosGraficoTipo>({});
  const [filtrosAplicados, setFiltrosAplicados] = useState<FiltrosGraficoTipo>({});
  const [dimension, setDimension] = useState<ClaveDimension>("dependencia");
  const [tipoGrafico, setTipoGrafico] = useState<TipoGrafico>("barra");
  const [top, setTop] = useState(TOP_INICIAL);
  const [datos, setDatos] = useState<ReporteGraficoDTO | null>(null);
  const [datosSexo, setDatosSexo] = useState<ReporteGraficoDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resumenFiltros, setResumenFiltros] = useState<{ etiqueta: string; valor: string }[]>([]);
  const [generandoPdf, setGenerandoPdf] = useState(false);
  const [isPending, startTransition] = useTransition();
  const peticionRef = useRef(0);

  const cargar = useCallback(
    (filtrosConsulta: FiltrosGraficoTipo, dimensionConsulta: ClaveDimension) => {
      const peticion = ++peticionRef.current;
      startTransition(async () => {
        setError(null);
        try {
          // La distribución por sexo alimenta el KPI de mujeres y la dona
          // secundaria aunque la dimensión principal sea otra.
          const [principal, porSexo] = await Promise.all([
            getReporteGraficoAction({
              condicion,
              agruparPor: dimensionConsulta,
              filtros: filtrosConsulta,
            }),
            getReporteGraficoAction({
              condicion,
              agruparPor: "sexo",
              filtros: filtrosConsulta,
            }),
          ]);
          if (peticion !== peticionRef.current) return;
          if ("error" in principal) {
            setError(principal.error);
            return;
          }
          if ("error" in porSexo) {
            setError(porSexo.error);
            return;
          }
          setDatos(principal);
          setDatosSexo(porSexo);
        } catch (excepcion) {
          if (peticion !== peticionRef.current) return;
          setError(
            excepcion instanceof Error
              ? excepcion.message
              : "No fue posible generar el gráfico.",
          );
        }
      });
    },
    [condicion],
  );

  useEffect(() => {
    if (!puedeVer || !puedeEstadisticas) return;
    cargar(filtrosAplicados, dimension);
  }, [cargar, dimension, filtrosAplicados, puedeVer, puedeEstadisticas]);

  const cambiarDimension = (nueva: ClaveDimension) => {
    setDimension(nueva);
    // Evita mezclar el título de la nueva dimensión con las cifras anteriores
    // mientras llega la respuesta.
    setDatos(null);
    const definicion = dimensionPorClave(nueva);
    setTipoGrafico(definicion?.graficoPorDefecto ?? "barra");
  };

  const aplicar = () => {
    setDatos(null);
    setDatosSexo(null);
    setFiltrosAplicados({ ...filtros });
  };
  const limpiar = () => {
    setDatos(null);
    setDatosSexo(null);
    setFiltros({});
    setFiltrosAplicados({});
  };

  const dimensionActual = dimensionPorClave(dimension);
  const etiquetaDimension = dimensionActual?.etiqueta ?? "Categoría";
  const topEfectivo =
    tipoGrafico === "dona" ? (top === 0 ? TOP_DONA : Math.min(top, TOP_DONA)) : top;

  const graficoPrincipal = useMemo(
    () => construirDatosGrafico(datos?.items ?? [], datos?.total ?? 0, topEfectivo),
    [datos, topEfectivo],
  );
  const graficoDetalle = useMemo(
    () => construirDatosGrafico(datos?.items ?? [], datos?.total ?? 0, 0),
    [datos],
  );
  const graficoSexo = useMemo(
    () => construirDatosGrafico(datosSexo?.items ?? [], datosSexo?.total ?? 0, TOP_DONA),
    [datosSexo],
  );

  const femenino = datosSexo?.items.find((item) =>
    /^(femenino|f)$/i.test(item.etiqueta.trim()),
  );
  const totalSexo = datosSexo?.total ?? 0;
  const porcentajeMujeres =
    totalSexo > 0 && femenino ? (femenino.total / totalSexo) * 100 : 0;

  const titulo = condicion === "pasivo" ? "Panel gráfico de pasivos" : "Panel gráfico";
  const descripcion =
    condicion === "pasivo"
      ? "Explore el personal pasivo por estructura, nómina, sexo, formación y vivienda."
      : "Explore el personal activo por estructura, cargo, nómina, sexo, formación y vivienda.";

  const descargarPdf = async () => {
    setGenerandoPdf(true);
    try {
      const marca = await cargarMarcaPdf();
      await descargarReporteGraficosPdf({
        marca,
        titulo,
        subtitulo: descripcion,
        generadoEn: new Date(),
        filtros: resumenFiltros,
        kpis: [
          { etiqueta: "Total de personas", valor: formatearNumero(datos?.total ?? 0) },
          {
            etiqueta: "Mujeres",
            valor: formatearPorcentaje(porcentajeMujeres),
            detalle: `${formatearNumero(femenino?.total ?? 0)} personas`,
          },
          {
            etiqueta: "Categorías",
            valor: formatearNumero(graficoPrincipal.totalCategorias),
            detalle: etiquetaDimension,
          },
          {
            etiqueta: "Mayor grupo",
            valor: graficoPrincipal.mayor
              ? formatearNumero(graficoPrincipal.mayor.total)
              : "—",
            detalle: graficoPrincipal.mayor?.etiqueta ?? "Sin datos",
          },
        ],
        dimension: etiquetaDimension,
        tipoGrafico,
        datos: graficoDetalle.datos,
        sexo: graficoSexo.datos,
        total: datos?.total ?? 0,
      });
    } catch (excepcion) {
      toast.error(
        excepcion instanceof Error ? excepcion.message : "No fue posible generar el PDF.",
      );
    } finally {
      setGenerandoPdf(false);
    }
  };

  if (status === "loading") {
    return <PanelCargando />;
  }

  return (
    <section className="flex flex-col gap-4 px-6 py-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <BarChart3 className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight">{titulo}</h1>
            <p className="max-w-[70ch] text-sm text-muted-foreground">{descripcion}</p>
          </div>
        </div>
        {puedeVer && puedeEstadisticas ? (
          <Button
            type="button"
            onClick={() => void descargarPdf()}
            disabled={generandoPdf || !datos}
            className="min-h-11 shrink-0"
          >
            {generandoPdf ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-4" aria-hidden="true" />
            )}
            {generandoPdf ? "Generando PDF…" : "Descargar PDF"}
          </Button>
        ) : null}
      </header>

      {!puedeVer ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm font-medium text-destructive"
        >
          No tiene permisos suficientes para consultar reportes (se requiere{" "}
          {PERMISO_REPORTES.ver}).
        </div>
      ) : null}

      {puedeVer && !puedeEstadisticas ? (
        <div
          role="alert"
          className="rounded-md border border-amber-500/50 bg-amber-500/10 p-4 text-sm font-medium text-amber-800 dark:text-amber-300"
        >
          El panel gráfico requiere el permiso {PERMISO_REPORTES.estadisticas}.
        </div>
      ) : null}

      {puedeVer && puedeEstadisticas ? (
        <>
          <FiltrosPanel
            condicion={condicion}
            filtros={filtros}
            filtrosAplicados={filtrosAplicados}
            onResumen={setResumenFiltros}
            onCambiar={setFiltros}
            onLimpiar={limpiar}
            onAplicar={aplicar}
            totalResultados={datos?.total}
            cargando={isPending}
          />

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <KpiReporte
              titulo="Total de personas"
              valor={isPending && !datos ? "—" : formatearNumero(datos?.total ?? 0)}
              detalle="Según filtros"
              icono={Users}
            />
            <KpiReporte
              titulo="Mujeres"
              valor={isPending && !datosSexo ? "—" : formatearPorcentaje(porcentajeMujeres)}
              detalle={`${formatearNumero(femenino?.total ?? 0)} personas`}
              icono={UserRound}
            />
            <KpiReporte
              titulo="Categorías"
              valor={isPending && !datos ? "—" : formatearNumero(graficoPrincipal.totalCategorias)}
              detalle={etiquetaDimension}
              icono={Layers}
            />
            <KpiReporte
              titulo="Mayor grupo"
              valor={
                graficoPrincipal.mayor ? formatearNumero(graficoPrincipal.mayor.total) : "—"
              }
              detalle={graficoPrincipal.mayor?.etiqueta ?? "Sin datos"}
              icono={TrendingUp}
            />
          </div>

          <ConstructorGrafico
            dimension={dimension}
            tipoGrafico={tipoGrafico}
            top={top}
            onDimensionChange={cambiarDimension}
            onTipoGraficoChange={setTipoGrafico}
            onTopChange={setTop}
          />

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="border-border/60 shadow-sm lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Personas por {etiquetaDimension.toLowerCase()}
                </CardTitle>
                <CardDescription>
                  {isPending
                    ? "Actualizando el conteo…"
                    : graficoPrincipal.otros
                      ? `Se muestran ${topEfectivo} categorías y se agruparon ${graficoPrincipal.restantes} en «Otros».`
                      : "Conteo de personas que cumplen los filtros aplicados."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isPending && !datos ? (
                  <Skeleton className="h-[360px] w-full" />
                ) : graficoPrincipal.datos.length === 0 ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">
                    Sin datos para los filtros seleccionados.
                  </p>
                ) : tipoGrafico === "dona" ? (
                  <GraficoDona data={graficoPrincipal.datos} altura={380} />
                ) : (
                  <GraficoBarras data={graficoPrincipal.datos} />
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Distribución por sexo</CardTitle>
                <CardDescription>Composición del mismo universo filtrado.</CardDescription>
              </CardHeader>
              <CardContent>
                {isPending && !datosSexo ? (
                  <Skeleton className="h-[320px] w-full" />
                ) : graficoSexo.datos.length === 0 ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">
                    Sin datos de sexo.
                  </p>
                ) : (
                  <GraficoDona data={graficoSexo.datos} />
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Detalle por {etiquetaDimension.toLowerCase()}</CardTitle>
              <CardDescription>
                Cifras exactas del conteo; el porcentaje se calcula sobre el total de personas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TablaDetalleGrafico
                datos={graficoDetalle.datos}
                etiquetaDimension={etiquetaDimension}
                totalPersonas={datos?.total}
              />
            </CardContent>
          </Card>

          {isPending ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Actualizando…
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function PanelCargando() {
  return (
    <section className="flex flex-col gap-4 px-6 py-4">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-44 w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, indice) => (
          <Skeleton key={indice} className="h-24 w-full" />
        ))}
      </div>
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-[380px] w-full" />
    </section>
  );
}
