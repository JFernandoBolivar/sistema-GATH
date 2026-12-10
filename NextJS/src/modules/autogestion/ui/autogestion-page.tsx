"use client";

/**
 * Página de autogestión: cuestionario de censo (preguntas dinámicas),
 * ver mi censo y reporte por dependencias. Cliente + react-hook-form +
 * zodResolver; las acciones van envueltas en useTransition (R8) y se delegan
 * a las Server Actions del módulo (R7). Opera con DTOs (R5).
 */
import { LIMITES_TEXTO } from "@/shared/validation/limites-texto";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { ClipboardList, FileDown, Loader2, Save, Search } from "lucide-react";
import { useSession } from "next-auth/react";

import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { Button } from "@/shared/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { DataTable } from "@/shared/ui/components/data-table";
import { Field } from "@/shared/ui/components/field";
import { Input } from "@/shared/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Textarea } from "@/shared/ui/components/textarea";
import { Label } from "@/shared/ui/components/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";

import type {
  ItemRespuestaInputDTO,
  MetricasCensoDTO,
  PreguntaCensoDTO,
  ReporteDependenciaDTO,
  RespuestaCensoDTO,
} from "../application/dtos/censo-dto";
import {
  descargarExcelCensoAction,
  getMetricasCensoAction,
  getMiCensoAction,
  getPreguntasCensoAction,
  getReporteDependenciasCensoAction,
  guardarMiCensoAction,
  obtenerCensoPorCedulaAction,
} from "../infrastructure/actions/autogestion-actions";
import { CensoBarrasChart } from "./censo-barras-chart";
import { buildCensoMetricasChartData } from "./censo-metricas-chart-data";
import { CensoDonutChart } from "./censo-donut-chart";
import { construirColumnasReporteDependencias } from "./autogestion-columnas";

export default function AutogestionPage() {
  const { data: session } = useSession();
  const permisos = session?.user?.permisos;
  const puedeVerTodos = tienePermiso(permisos, "autogestion.censo_ver_todos");
  const puedeExportar = tienePermiso(permisos, "autogestion.censo_exportar");
  const puedeActualizarPropio = tienePermiso(permisos, "autogestion.censo_actualizar_propio");

  const [preguntas, setPreguntas] = useState<PreguntaCensoDTO[]>([]);
  const [miCenso, setMiCenso] = useState<RespuestaCensoDTO[]>([]);
  const [reporte, setReporte] = useState<ReporteDependenciaDTO[]>([]);
  const [metricas, setMetricas] = useState<MetricasCensoDTO | null>(null);
  const [respuestas, setRespuestas] = useState<Record<number, ItemRespuestaInputDTO>>({});
  const [tab, setTab] = useState<"censo" | "reporte" | "metricas">("censo");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [busquedaCedula, setBusquedaCedula] = useState("");
  const [censoPorCedula, setCensoPorCedula] = useState<RespuestaCensoDTO[] | null>(null);
  const [busquedaError, setBusquedaError] = useState<string | null>(null);

  const cargar = () => {
    startTransition(async () => {
      setError(null);
      try {
        const [p, mc] = await Promise.all([
          getPreguntasCensoAction(),
          getMiCensoAction(),
        ]);
        setPreguntas(p);
        setMiCenso(mc);

        if (puedeVerTodos) {
          const [rep, met] = await Promise.all([
            getReporteDependenciasCensoAction(),
            getMetricasCensoAction(),
          ]);
          setReporte(rep);
          setMetricas(met);
        }
      } catch {
        setError("No fue posible cargar el censo.");
      }
    });
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puedeVerTodos]);

  const setRespuesta = (preguntaId: number, parcial: Partial<ItemRespuestaInputDTO>) => {
    setRespuestas((prev) => ({ ...prev, [preguntaId]: { ...prev[preguntaId], ...parcial, preguntaId } }));
  };

  const onGuardar = () => {
    if (!puedeActualizarPropio) {
      setError("No tiene permisos para responder o actualizar el censo.");
      return;
    }
    startTransition(async () => {
      setError(null);
      setExito(null);
      const items = Object.values(respuestas);
      if (items.length === 0) {
        setError("No ha respondido ninguna pregunta.");
        return;
      }
      const resultado = await guardarMiCensoAction(items);
      if (resultado && typeof resultado === "object" && "error" in resultado) {
        setError((resultado as { error: string }).error);
        return;
      }
      setRespuestas({});
      setExito("Censo guardado correctamente.");
      setMiCenso(resultado as unknown as RespuestaCensoDTO[]);
    });
  };

  const onBuscarCedula = (e: FormEvent) => {
    e.preventDefault();
    if (!puedeVerTodos) return;
    startTransition(async () => {
      setBusquedaError(null);
      const resultado = await obtenerCensoPorCedulaAction(busquedaCedula);
      if (resultado && typeof resultado === "object" && "error" in resultado) {
        setBusquedaError((resultado as { error: string }).error);
        setCensoPorCedula(null);
        return;
      }
      setCensoPorCedula(resultado as RespuestaCensoDTO[]);
    });
  };

  const onExportarExcel = () => {
    if (!puedeExportar) return;
    startTransition(async () => {
      setError(null);
      const resultado = await descargarExcelCensoAction();
      if (!(resultado instanceof Blob)) {
        setError((resultado as { error: string }).error ?? "No fue posible exportar el censo.");
        return;
      }
      const url = window.URL.createObjectURL(resultado);
      const a = document.createElement("a");
      a.href = url;
      a.download = `censo-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    });
  };

  const columnasReporteDependencias = construirColumnasReporteDependencias();

  return (
    <section className="flex flex-col gap-4 px-6 py-4">
      <header className="flex items-center gap-2">
        <ClipboardList className="size-5 text-muted-foreground" aria-hidden="true" />
        <h1 className="text-xl font-semibold tracking-tight">Autogestión</h1>
      </header>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {exito && <p role="status" className="text-sm text-emerald-600">{exito}</p>}

      <Tabs value={tab} onValueChange={(v) => setTab(v as "censo" | "reporte" | "metricas")}>
        <TabsList>
          <TabsTrigger value="censo">Cuestionario</TabsTrigger>
          {puedeVerTodos && <TabsTrigger value="reporte">Reporte por dependencias</TabsTrigger>}
          {puedeVerTodos && <TabsTrigger value="metricas">Métricas</TabsTrigger>}
        </TabsList>

        <TabsContent value="censo">
          {puedeExportar && (
            <div className="flex items-center justify-between">
              <div />
              <Button onClick={onExportarExcel} variant="outline" disabled={isPending}>
                {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <FileDown className="size-4" aria-hidden="true" />}
                Exportar Excel
              </Button>
            </div>
          )}
          {puedeVerTodos && (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle>Consultar censo por cédula</CardTitle>
                <CardDescription>
                  Busque las respuestas del censo de un empleado por su cédula de identidad.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <form onSubmit={onBuscarCedula} className="flex items-end gap-2 md:w-96" noValidate>
                  <Field>
                    <Label htmlFor="busquedaCedula">Cédula</Label>
                    <Input
                      id="busquedaCedula"
                      value={busquedaCedula}
                      onChange={(e) => setBusquedaCedula(e.target.value)}
                      placeholder="Ej. 12345678"
                    />
                  </Field>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
                    Buscar
                  </Button>
                </form>

                {busquedaError && <p role="alert" className="text-sm text-destructive">{busquedaError}</p>}

                {censoPorCedula && (
                  censoPorCedula.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Este empleado no tiene respuestas de censo registradas.</p>
                  ) : (
                    <div className="overflow-hidden rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Pregunta</TableHead>
                            <TableHead>Respuesta</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {censoPorCedula.map((r) => (
                            <TableRow key={r.id}>
                              <TableCell className="font-medium">{r.preguntaEnunciado}</TableCell>
                              <TableCell>{r.opcionTexto ?? r.respuestaTexto}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )
                )}
              </CardContent>
            </Card>
          )}

          <div className="flex flex-col gap-4">
            {preguntas.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay preguntas de censo disponibles.</p>
            ) : (
              preguntas.map((pregunta, idx) => (
                <Card key={pregunta.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{idx + 1}. {pregunta.enunciado}</CardTitle>
                    <CardDescription>{pregunta.tipo}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {pregunta.opciones.length > 0 ? (
                      <RadioGroup
                        value={String(respuestas[pregunta.id]?.opcionId ?? "")}
                        onValueChange={(valor) =>
                          setRespuesta(pregunta.id, { opcionId: Number(valor) })
                        }
                        className="flex flex-col gap-2"
                      >
                        {pregunta.opciones.map((opcion) => (
                          <div key={opcion.id} className="flex items-center gap-2">
                            <RadioGroupItem
                              value={String(opcion.id)}
                              id={`pregunta-${pregunta.id}-${opcion.id}`}
                            />
                            <Label
                              htmlFor={`pregunta-${pregunta.id}-${opcion.id}`}
                              className="text-sm font-normal"
                            >
                              {opcion.texto}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    ) : (
                      <Textarea
                        rows={3}
                        maxLength={LIMITES_TEXTO.motivo.max}
                        className="resize-none"
                        placeholder="Escriba su respuesta"
                        value={respuestas[pregunta.id]?.respuesta ?? ""}
                        onChange={(e) => setRespuesta(pregunta.id, { respuesta: e.target.value })}
                      />
                    )}
                  </CardContent>
                </Card>
              ))
            )}
            <div>
              <Button onClick={onGuardar} disabled={isPending || !puedeActualizarPropio}>
                {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                Guardar censo
              </Button>
            </div>
          </div>
        </TabsContent>

        {puedeVerTodos && (
          <TabsContent value="reporte">
            <DataTable
              columns={columnasReporteDependencias}
              data={reporte}
              emptyMessage="Sin datos de reporte."
            />
          </TabsContent>
        )}

        {puedeVerTodos && (
          <TabsContent value="metricas">
            {isPending && !metricas ? (
              <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
            ) : !metricas ? (
              <p className="text-sm text-muted-foreground">No fue posible cargar las métricas.</p>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Card><CardContent className="flex flex-col gap-1 p-4"><span className="text-sm text-muted-foreground">Empleados censados</span><span className="text-2xl font-semibold">{metricas.totalEmpleadosCensados}</span></CardContent></Card>
                  <Card><CardContent className="flex flex-col gap-1 p-4"><span className="text-sm text-muted-foreground">Total respuestas</span><span className="text-2xl font-semibold">{metricas.totalRespuestas}</span></CardContent></Card>
                  <Card><CardContent className="flex flex-col gap-1 p-4"><span className="text-sm text-muted-foreground">Dependencias</span><span className="text-2xl font-semibold">{metricas.porDependencia.length}</span></CardContent></Card>
                </div>

                {(() => {
                  const chartData = buildCensoMetricasChartData(metricas);
                  return (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <Card>
                        <CardHeader className="pb-4">
                          <CardTitle>Progreso del censo</CardTitle>
                          <CardDescription>Empleados censados respecto al total.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col items-center gap-4">
                          <CensoDonutChart data={chartData.donutData} total={chartData.donutTotal} />
                          <div className="flex gap-6 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="size-3 rounded-full" style={{ backgroundColor: "var(--chart-1)" }} />
                              <span>Respondido: <strong>{chartData.respondido}</strong></span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="size-3 rounded-full" style={{ backgroundColor: "var(--chart-2)" }} />
                              <span>No Respondido: <strong>{chartData.noRespondido}</strong></span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-4">
                          <CardTitle>Respuestas por dependencia</CardTitle>
                          <CardDescription>Empleados censados y pendientes en cada dependencia.</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {chartData.barData.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">Sin datos por dependencia.</p>
                          ) : (
                            <CensoBarrasChart data={chartData.barData} />
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  );
                })()}

                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle>Censo por dependencia</CardTitle>
                    <CardDescription>Empleados censados respecto al total por dependencia.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      columns={columnasReporteDependencias}
                      data={metricas.porDependencia}
                      emptyMessage="Sin datos por dependencia."
                      hideColumnsMenu
                    />
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>
    </section>
  );
}
