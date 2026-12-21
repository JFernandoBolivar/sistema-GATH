"use client";

/**
 * Tablero gráfico de reportes (activos o pasivos).
 *
 * Un solo llamado al backend agrega todas las dimensiones del tablero; cada
 * tarjeta se puede leer como gráfico o tabla y descargar por separado, y el
 * botón principal descarga el informe completo. Los filtros se aplican solos
 * (con una breve espera) para que el tablero se sienta vivo.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { BarChart3, Download, Layers, Loader2, TrendingUp, UserRound, Users } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { PERMISO_REPORTES } from "../../domain/value-objects/permisos-reportes";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { ReporteGraficoDTO } from "../../application/dtos/reporte-dto";
import { getReportesGraficosPanelAction } from "../../infrastructure/actions/reportes-actions";
import type { FiltrosGraficoTipo } from "../schema/schema-filtros-graficos";
import { ChartCard } from "./chart-card";
import {
  construirDatosGrafico,
  formatearNumero,
  formatearPorcentaje,
  TOP_BARRAS_GRAFICO,
  TOP_DONA_GRAFICO,
} from "./chart-data";
import { FiltrosPanel } from "./filtros-panel";
import { GraficoBarrasLazy, GraficoDonaLazy } from "./graficos-lazy";
import { KpiReporte } from "./kpi-reporte";
import { cargarMarcaPdf } from "./marca-pdf";
import { descargarReporteGraficosPdf } from "./reporte-pdf";

type TarjetaPanel = {
  clave: string;
  titulo: string;
  descripcion: string;
  tipo: "barra" | "dona";
  seccion: string;
};

/** Catálogo del tablero: dimensiones que el backend ya agrega. */
const TARJETAS: TarjetaPanel[] = [
  {
    clave: "dependencia",
    titulo: "¿Cómo se distribuye el personal por estructura?",
    descripcion: "Personas por dependencia.",
    tipo: "barra",
    seccion: "estructura",
  },
  {
    clave: "cargo",
    titulo: "Cargos con más personal",
    descripcion: "Cargos con mayor conteo.",
    tipo: "barra",
    seccion: "cargos",
  },
  {
    clave: "grado",
    titulo: "Distribución por grado",
    descripcion: "Personas por grado.",
    tipo: "barra",
    seccion: "grado",
  },
  {
    clave: "sexo",
    titulo: "Composición por sexo",
    descripcion: "Participación de cada sexo en la plantilla.",
    tipo: "dona",
    seccion: "sexo",
  },
  {
    clave: "tipo_nomina",
    titulo: "Composición por tipo de nómina",
    descripcion: "Régimen de nómina del personal.",
    tipo: "dona",
    seccion: "nomina",
  },
  {
    clave: "estado_civil",
    titulo: "Estado civil",
    descripcion: "Situación civil declarada.",
    tipo: "dona",
    seccion: "estado-civil",
  },
  {
    clave: "municipio",
    titulo: "Municipios con más personal",
    descripcion: "Municipios con mayor conteo.",
    tipo: "barra",
    seccion: "municipio",
  },
  {
    clave: "region",
    titulo: "Distribución por región",
    descripcion: "Personas por región administrativa.",
    tipo: "barra",
    seccion: "region",
  },
  {
    clave: "condicion_vivienda",
    titulo: "Condición de vivienda",
    descripcion: "Tipo de vivienda declarada.",
    tipo: "dona",
    seccion: "vivienda",
  },
];

const GRUPOS: { titulo: string; claves: string[] }[] = [
  { titulo: "Estructura y cargos", claves: ["dependencia", "cargo", "grado"] },
  { titulo: "Personas", claves: ["sexo", "tipo_nomina", "estado_civil"] },
  { titulo: "Ubicación y vivienda", claves: ["municipio", "region", "condicion_vivienda"] },
];

const TARJETA_POR_CLAVE = new Map(TARJETAS.map((tarjeta) => [tarjeta.clave, tarjeta]));

/** Los grados del catálogo son códigos ("2", "99"): se leen mejor con contexto. */
const ETIQUETAS_ESPECIALES: Record<string, (valor: string) => string> = {
  grado: (valor) => (valor === "99" ? "Sin especificar (99)" : `Grado ${valor}`),
};

type Panel = Record<string, ReporteGraficoDTO | { error: string }>;

export function PanelGraficosPage({ condicion }: { condicion: "activo" | "pasivo" }) {
  const { data: session, status } = useSession();
  const permisos = session?.user?.permisos;
  const puedeVer = tienePermiso(permisos, PERMISO_REPORTES.ver);
  const puedeEstadisticas = tienePermiso(permisos, PERMISO_REPORTES.estadisticas);

  const [filtros, setFiltros] = useState<FiltrosGraficoTipo>({});
  const [filtrosAplicados, setFiltrosAplicados] = useState<FiltrosGraficoTipo>({});
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [desactualizada, setDesactualizada] = useState(false);
  const [resumenFiltros, setResumenFiltros] = useState<{ etiqueta: string; valor: string }[]>([]);
  const [generandoTodo, setGenerandoTodo] = useState(false);
  const [isPending, startTransition] = useTransition();
  const peticionRef = useRef(0);

  const cargar = useCallback(
    (filtrosConsulta: FiltrosGraficoTipo) => {
      const peticion = ++peticionRef.current;
      startTransition(async () => {
        setError(null);
        try {
          const respuesta = await getReportesGraficosPanelAction({
            condicion,
            agruparPor: TARJETAS.map((tarjeta) => tarjeta.clave),
            filtros: filtrosConsulta,
          });
          if (peticion !== peticionRef.current) return;
          if ("error" in respuesta) {
            setError(respuesta.error ?? "No fue posible generar el panel de gráficos.");
            return;
          }
          setPanel(respuesta.datos);
        } catch (excepcion) {
          if (peticion !== peticionRef.current) return;
          const mensaje =
            excepcion instanceof Error
              ? excepcion.message
              : "No fue posible generar el panel de gráficos.";
          // Tras desplegar, una pestaña abierta conserva acciones del build anterior.
          if (
            /Server Components|older or newer deployment|Failed to find Server Action/i.test(
              mensaje,
            )
          ) {
            setDesactualizada(true);
            setError(null);
            return;
          }
          setError(mensaje);
        }
      });
    },
    [condicion],
  );

  // Los filtros se aplican solos tras una breve pausa.
  useEffect(() => {
    const temporizador = setTimeout(() => setFiltrosAplicados({ ...filtros }), 500);
    return () => clearTimeout(temporizador);
  }, [filtros]);

  useEffect(() => {
    if (!puedeVer || !puedeEstadisticas) return;
    cargar(filtrosAplicados);
  }, [cargar, filtrosAplicados, puedeVer, puedeEstadisticas]);

  const limpiar = () => {
    setFiltros({});
    setFiltrosAplicados({});
    setPanel(null);
  };

  const datosDe = useCallback(
    (clave: string, top: number) => {
      const valor = panel?.[clave];
      if (!valor || "error" in valor) return null;
      const datos = construirDatosGrafico(valor.items ?? [], valor.total ?? 0, top);
      const formato = ETIQUETAS_ESPECIALES[clave];
      return formato
        ? {
            ...datos,
            datos: datos.datos.map((item) => ({ ...item, etiqueta: formato(item.etiqueta) })),
          }
        : datos;
    },
    [panel],
  );

  const totalPersonas = useMemo(() => {
    const valor = panel?.dependencia;
    return valor && !("error" in valor) ? valor.total : 0;
  }, [panel]);

  const sexo = datosDe("sexo", 0);
  const femenino = sexo?.datos.find((item) => /^(femenino|f)$/i.test(item.etiqueta.trim()));
  const porcentajeMujeres =
    sexo && sexo.totalPersonas > 0 && femenino ? (femenino.total / sexo.totalPersonas) * 100 : 0;

  const dependencia = datosDe("dependencia", 0);

  const titulo = condicion === "pasivo" ? "Panel gráfico de pasivos" : "Panel gráfico";
  const descripcion =
    condicion === "pasivo"
      ? "Personal pasivo por estructura, nómina, sexo, formación y vivienda."
      : "Personal activo por estructura, cargo, nómina, sexo, formación y vivienda.";

  const kpisPdf = () => [
    { etiqueta: "Total de personas", valor: formatearNumero(totalPersonas) },
    {
      etiqueta: "Mujeres",
      valor: formatearPorcentaje(porcentajeMujeres),
      detalle: `${formatearNumero(femenino?.total ?? 0)} personas`,
    },
    {
      etiqueta: "Categorías",
      valor: formatearNumero(dependencia?.totalCategorias ?? 0),
      detalle: "Dependencia",
    },
    {
      etiqueta: "Mayor grupo",
      valor: dependencia?.mayor ? formatearNumero(dependencia.mayor.total) : "—",
      detalle: dependencia?.mayor?.etiqueta ?? "Sin datos",
    },
  ];

  const descargar = async (tarjeta?: TarjetaPanel) => {
    const marca = await cargarMarcaPdf();
    const secciones = (tarjeta ? [tarjeta] : TARJETAS).map((item) => ({
      titulo: item.titulo,
      datos: datosDe(item.clave, 0)?.datos ?? [],
    }));
    await descargarReporteGraficosPdf({
      marca,
      titulo,
      subtitulo: descripcion,
      generadoEn: new Date(),
      filtros: resumenFiltros,
      kpis: tarjeta ? [] : kpisPdf(),
      secciones,
      total: totalPersonas,
      archivo: tarjeta ? `panel-grafico-${tarjeta.seccion}` : "panel-grafico",
    });
  };

  const descargarTodo = async () => {
    setGenerandoTodo(true);
    try {
      await descargar();
    } catch (excepcion) {
      toast.error(
        excepcion instanceof Error ? excepcion.message : "No fue posible generar el PDF.",
      );
    } finally {
      setGenerandoTodo(false);
    }
  };

  if (status === "loading") {
    return <PanelCargando />;
  }

  return (
    <section className="flex flex-col gap-4 px-4 py-4 sm:px-6">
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
            onClick={() => void descargarTodo()}
            disabled={generandoTodo || !panel}
            className="min-h-11 shrink-0"
          >
            {generandoTodo ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-4" aria-hidden="true" />
            )}
            {generandoTodo ? "Generando PDF…" : "Descargar todo (PDF)"}
          </Button>
        ) : null}
      </header>

      {!puedeVer ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm font-medium text-destructive"
        >
          No tiene permisos suficientes para consultar reportes (se requiere {PERMISO_REPORTES.ver}
          ).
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
            onAplicar={() => setFiltrosAplicados({ ...filtros })}
            totalResultados={panel ? totalPersonas : undefined}
            cargando={isPending}
            autoAplicar
          />

          {desactualizada ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-lg border border-warning/50 bg-warning-soft p-3 text-sm text-warning sm:flex-row sm:items-center sm:justify-between"
            >
              <span>La página quedó desactualizada después de una actualización del sistema.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => window.location.reload()}
              >
                Recargar página
              </Button>
            </div>
          ) : error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <KpiReporte
              titulo="Total de personas"
              valor={isPending && !panel ? "—" : formatearNumero(totalPersonas)}
              detalle="Según filtros"
              icono={Users}
            />
            <KpiReporte
              titulo="Mujeres"
              valor={isPending && !panel ? "—" : formatearPorcentaje(porcentajeMujeres)}
              detalle={`${formatearNumero(femenino?.total ?? 0)} personas`}
              icono={UserRound}
            />
            <KpiReporte
              titulo="Categorías"
              valor={isPending && !panel ? "—" : formatearNumero(dependencia?.totalCategorias ?? 0)}
              detalle="Dependencia"
              icono={Layers}
            />
            <KpiReporte
              titulo="Mayor grupo"
              valor={
                isPending && !panel
                  ? "—"
                  : dependencia?.mayor
                    ? formatearNumero(dependencia.mayor.total)
                    : "—"
              }
              detalle={dependencia?.mayor?.etiqueta ?? "Sin datos"}
              icono={TrendingUp}
            />
          </div>

          {GRUPOS.map((grupo) => (
            <section key={grupo.titulo} className="flex flex-col gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {grupo.titulo}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {grupo.claves.map((clave, indice) => {
                  const tarjeta = TARJETA_POR_CLAVE.get(clave);
                  if (!tarjeta) return null;
                  const ultimaImpar =
                    indice === grupo.claves.length - 1 && grupo.claves.length % 2 === 1;
                  const valor = panel?.[clave];
                  const errorTarjeta = valor && "error" in valor ? valor.error : null;
                  const grafico = datosDe(
                    clave,
                    tarjeta.tipo === "dona" ? TOP_DONA_GRAFICO : TOP_BARRAS_GRAFICO,
                  );
                  const tabla = datosDe(clave, 0);
                  return (
                    <div
                      key={clave}
                      className={`min-w-0 ${ultimaImpar ? "sm:col-span-2 xl:col-span-1" : ""}`}
                    >
                      <ChartCard
                        titulo={tarjeta.titulo}
                        descripcion={tarjeta.descripcion}
                        ariaLabel={`${tarjeta.titulo}: ${
                          grafico?.datos
                            .slice(0, 3)
                            .map((item) => `${item.etiqueta} ${formatearNumero(item.total)}`)
                            .join(", ") ?? "sin datos"
                        }`}
                        tabla={{
                          columnas: ["Categoría", "Personas", "%"],
                          filas:
                            tabla?.datos.map((item) => [
                              item.etiqueta,
                              item.total,
                              `${item.porcentaje.toFixed(1)}%`,
                            ]) ?? [],
                        }}
                        onPdf={() => descargar(tarjeta)}
                        cargando={isPending && !valor}
                        error={errorTarjeta}
                        vacio={
                          !errorTarjeta &&
                          !!valor &&
                          !("error" in valor) &&
                          (grafico?.datos.length ?? 0) === 0
                        }
                      >
                        {grafico && tarjeta.tipo === "dona" ? (
                          <GraficoDonaLazy data={grafico.datos} altura={300} />
                        ) : grafico ? (
                          <GraficoBarrasLazy data={grafico.datos} />
                        ) : null}
                      </ChartCard>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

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
    <section className="flex flex-col gap-4 px-4 py-4 sm:px-6">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-44 w-full" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, indice) => (
          <Skeleton key={indice} className="h-24 w-full" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, indice) => (
          <Skeleton key={indice} className="h-80 w-full" />
        ))}
      </div>
    </section>
  );
}
