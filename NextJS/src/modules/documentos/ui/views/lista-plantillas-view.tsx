"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  CheckCircle2,
  ChevronDown,
  Copy,
  FilePenLine,
  FilePlus2,
  FileText,
  FileUp,
  ListFilter,
  MoreHorizontal,
  Pencil,
  Power,
  PowerOff,
} from "lucide-react";
import { toast } from "sonner";

import PageLayout from "@/components/layout/page-layout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BarraFiltros, type FiltroActivoChip } from "@/shared/ui/components/barra-filtros";
import { StatusBadge, type TonoEstado } from "@/shared/ui/components/status-badge";
import { TablaDesplegable } from "@/shared/ui/components/tabla-desplegable";
import { VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { useRutaDocumentos } from "../hooks/use-ruta-documentos";
import type { FirmanteDocumento, PlantillaResumen } from "../../domain/entities/plantilla";
import { activarPlantillaAction, duplicarPlantillaAction } from "../../infrastructure/actions/documentos-actions";
import { CrearPlantillaDialog } from "../components/crear-plantilla-dialog";
import { PanelProcesosPuntoCuenta } from "../components/panel-procesos-punto-cuenta";
import { usePermisosDocumentos } from "../hooks/use-permisos-documentos";
import { usePlantillas, useVariables } from "../hooks/use-documentos-datos";
import { agruparProcesos } from "../../domain/lib/procesos";
import { ETIQUETA_FIRMANTE, ETIQUETA_MODO, estaPublicada, formatearFecha, tituloGrupoProceso } from "../lib/etiquetas";

type FiltroEstado = "todas" | "activas" | "inactivas" | "borrador";
type OrdenLista = "nombre" | "reciente";

const FILTROS_ESTADO: { id: FiltroEstado; etiqueta: string }[] = [
  { id: "todas", etiqueta: "Todas" },
  { id: "activas", etiqueta: "Activas" },
  { id: "inactivas", etiqueta: "Inactivas" },
  { id: "borrador", etiqueta: "Borradores" },
];

const COLADOR = new Intl.Collator("es", { sensitivity: "base" });

/** Firmante abreviado para la tabla (el nombre completo no cabe en una columna). */
const FIRMANTE_CORTO: Record<FirmanteDocumento, string> = {
  postulante: "Postulante",
  conatel: "CONATEL",
  ambos: "Ambos",
};

/** Fecha sin hora para la tabla; el detalle completo queda en el `title`. */
function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-VE", { day: "2-digit", month: "short", year: "numeric" });
}

function coincideEstado(p: PlantillaResumen, f: FiltroEstado): boolean {
  if (f === "todas") return true;
  if (f === "borrador") return !estaPublicada(p);
  return estaPublicada(p) && (f === "activas" ? p.activa : !p.activa);
}

/** Estado resumido de la plantilla: publicación, versión vigente y si está activa. */
function estadoCompacto(p: PlantillaResumen): { texto: string; tono: TonoEstado; icono: typeof FilePenLine } {
  if (!estaPublicada(p)) return { texto: "Borrador", tono: "neutral", icono: FilePenLine };
  if (p.cambios_sin_publicar) {
    return { texto: `Con cambios (v${p.ultima_version})`, tono: "warning", icono: AlertTriangle };
  }
  if (p.activa) return { texto: `Publicada v${p.ultima_version}`, tono: "success", icono: CheckCircle2 };
  return { texto: `Inactiva (v${p.ultima_version})`, tono: "neutral", icono: PowerOff };
}

function IconoTipo({ modo, className }: { modo: PlantillaResumen["modo"]; className?: string }) {
  const Icono = modo === "formulario" ? FileText : FileUp;
  return <Icono className={className ?? "size-5 shrink-0 text-primary"} aria-hidden />;
}

interface PropsLista {
  /** Filtros que llegan por la URL (`?grupo=punto_cuenta&proceso=…`). */
  filtrosIniciales?: { grupo?: string; proceso?: string };
  /** Abre el diálogo de creación al entrar (`?crear=1`). */
  crearAbiertoInicial?: boolean;
  procesoCrearInicial?: string;
}

export function ListaPlantillasView({ filtrosIniciales, crearAbiertoInicial, procesoCrearInicial }: PropsLista = {}) {
  const RUTA_DOCUMENTOS = useRutaDocumentos();
  const router = useRouter();
  const pathname = usePathname();
  const esEscritorio = useMediaQuery("(min-width: 768px)");
  const grupoActivo = filtrosIniciales?.grupo ?? "";
  const [filtroProceso, setFiltroProceso] = useState(filtrosIniciales?.proceso ?? "");
  const { plantillas, alertas, cargando, error, recargar } = usePlantillas({
    grupo: grupoActivo || undefined,
    proceso: filtroProceso || undefined,
  });
  const { catalogo, error: errorCatalogo, recargar: recargarCatalogo } = useVariables();
  const { puedeGestionar, puedeConfigurarPuntoCuenta } = usePermisosDocumentos();
  const [creando, setCreando] = useState(Boolean(crearAbiertoInicial));
  const [procesoNueva, setProcesoNueva] = useState<string | undefined>(procesoCrearInicial);
  const [aActivar, setAActivar] = useState<PlantillaResumen | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("todas");
  const [orden, setOrden] = useState<OrdenLista>("nombre");
  const [trabajando, setTrabajando] = useState<string | null>(null);

  const duplicar = async (p: PlantillaResumen) => {
    setTrabajando(p.id);
    const r = await duplicarPlantillaAction(p.id);
    setTrabajando(null);
    if (!r.success) return toast.error(r.error);
    toast.success("Plantilla duplicada como borrador.");
    await recargar();
    router.push(`${RUTA_DOCUMENTOS}/${r.data.id}`);
  };

  const confirmarActivacion = async () => {
    if (!aActivar) return;
    const objetivo = aActivar;
    setTrabajando(objetivo.id);
    const r = await activarPlantillaAction(objetivo.id, !objetivo.activa);
    setTrabajando(null);
    setAActivar(null);
    if (!r.success) return toast.error(r.error);
    toast.success(objetivo.activa ? "Plantilla desactivada." : "Plantilla activada.");
    await recargar();
  };

  const procesos = catalogo?.procesos ?? [];
  const gruposProceso = agruparProcesos(procesos);
  const procesosDelGrupo = grupoActivo ? procesos.filter((p) => p.grupo === grupoActivo) : procesos;

  const conteos = useMemo(
    () => ({
      todas: plantillas.length,
      activas: plantillas.filter((p) => estaPublicada(p) && p.activa).length,
      inactivas: plantillas.filter((p) => estaPublicada(p) && !p.activa).length,
      borrador: plantillas.filter((p) => !estaPublicada(p)).length,
    }),
    [plantillas],
  );

  const elegirGrupo = (grupo: string) => {
    setFiltroProceso("");
    router.replace(grupo ? `${pathname}?grupo=${encodeURIComponent(grupo)}` : pathname);
  };

  const limpiarFiltros = () => {
    setBusqueda("");
    setFiltroEstado("todas");
    setFiltroProceso("");
    if (grupoActivo) router.replace(pathname);
  };

  const abrirCreacion = (proceso?: string) => {
    setProcesoNueva(proceso);
    setCreando(true);
  };

  const texto = busqueda.trim().toLowerCase();
  const visibles = useMemo(() => {
    const filtradas = plantillas.filter(
      (p) =>
        coincideEstado(p, filtroEstado) &&
        (!filtroProceso || p.proceso === filtroProceso) &&
        (!texto ||
          `${p.nombre} ${p.codigo} ${p.descripcion ?? ""} ${p.proceso_etiqueta}`.toLowerCase().includes(texto)),
    );
    return filtradas.sort((a, b) => {
      if (orden === "reciente") {
        const fa = a.actualizada_en ? new Date(a.actualizada_en).getTime() : 0;
        const fb = b.actualizada_en ? new Date(b.actualizada_en).getTime() : 0;
        if (fa !== fb) return fb - fa;
      }
      return COLADOR.compare(a.nombre, b.nombre);
    });
  }, [plantillas, filtroEstado, filtroProceso, texto, orden]);

  const chips: FiltroActivoChip[] = [];
  if (busqueda.trim()) {
    chips.push({ id: "q", label: "Búsqueda", valorLegible: busqueda.trim(), onRemover: () => setBusqueda("") });
  }
  if (grupoActivo) {
    chips.push({
      id: "grupo",
      label: "Grupo",
      valorLegible: tituloGrupoProceso(grupoActivo),
      onRemover: () => elegirGrupo(""),
    });
  }
  if (filtroProceso) {
    const etiqueta = procesos.find((p) => p.codigo === filtroProceso)?.etiqueta ?? filtroProceso;
    chips.push({ id: "proceso", label: "Proceso", valorLegible: etiqueta, onRemover: () => setFiltroProceso("") });
  }
  if (filtroEstado !== "todas") {
    chips.push({
      id: "estado",
      label: "Estado",
      valorLegible: FILTROS_ESTADO.find((f) => f.id === filtroEstado)?.etiqueta ?? filtroEstado,
      onRemover: () => setFiltroEstado("todas"),
    });
  }
  const hayFiltros = chips.length > 0;

  const accionPrimaria =
    puedeGestionar && catalogo ? (
      <Button onClick={() => abrirCreacion()} className="min-h-11">
        <FilePlus2 aria-hidden /> Nueva plantilla
      </Button>
    ) : undefined;

  return (
    <PageLayout
      title="Plantillas de documentos"
      description="Formularios propios y formatos de terceros. Cree una plantilla, publíquela y actívela."
      accion={accionPrimaria}
    >
      <div className="mt-6 flex flex-col gap-5">
        {errorCatalogo && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
          >
            <span>No se pudo cargar el catálogo de procesos. Reintente antes de diseñar una plantilla.</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void recargarCatalogo()}>
              Reintentar
            </Button>
          </div>
        )}

        {alertas.length > 0 && (
          <section
            aria-labelledby="titulo-plantillas-faltantes"
            className="rounded-xl border border-warning/40 bg-warning-soft/60 p-4"
          >
            <h2 id="titulo-plantillas-faltantes" className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
              {alertas.length === 1 ? "Falta una plantilla por crear" : `Faltan ${alertas.length} plantillas por crear`}
            </h2>
            {alertas.length === 1 ? (
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-foreground/80">{alertas[0].mensaje}</p>
                {puedeGestionar && catalogo ? (
                  <Button asChild size="sm" variant="outline" className="self-start bg-background">
                    <Link
                      href={`${RUTA_DOCUMENTOS}?crear=1&proceso=${encodeURIComponent(alertas[0].proceso)}&grupo=punto_cuenta`}
                    >
                      <FilePlus2 aria-hidden /> Diseñar plantilla
                    </Link>
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm text-foreground/80">
                  Hay procesos activos que todavía no tienen una plantilla publicada.
                </p>
                <details className="mt-1">
                  <summary className="cursor-pointer text-sm font-medium text-foreground underline decoration-dotted underline-offset-2">
                    Ver cuáles
                  </summary>
                  <ul className="mt-2 grid gap-2">
                    {alertas.map((a) => (
                      <li key={a.proceso} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-sm text-foreground/80">{a.mensaje}</span>
                        {puedeGestionar && catalogo ? (
                          <Button asChild size="sm" variant="outline" className="self-start bg-background">
                            <Link
                              href={`${RUTA_DOCUMENTOS}?crear=1&proceso=${encodeURIComponent(a.proceso)}&grupo=punto_cuenta`}
                            >
                              <FilePlus2 aria-hidden /> Diseñar plantilla
                            </Link>
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </details>
              </>
            )}
          </section>
        )}

        <BarraFiltros
          busqueda={busqueda}
          onBusquedaChange={setBusqueda}
          placeholderBusqueda="Buscar por nombre, código, descripción o proceso…"
          totalResultados={cargando ? undefined : visibles.length}
          etiquetaResultados={visibles.length === 1 ? "plantilla" : "plantillas"}
          hayFiltrosActivos={hayFiltros}
          onLimpiarFiltros={limpiarFiltros}
          chipsActivos={chips}
          columnasEscritorio={3}
          tituloFiltrosMovil="Filtros de plantillas"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="filtro-grupo">Grupo de procesos</Label>
            <Select
              value={grupoActivo || "todos"}
              onValueChange={(valor) => elegirGrupo(valor === "todos" ? "" : valor)}
              disabled={gruposProceso.length === 0}
            >
              <SelectTrigger id="filtro-grupo" className="h-11 w-full text-sm">
                <SelectValue placeholder="Todos los procesos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los procesos</SelectItem>
                {gruposProceso.map((g) => (
                  <SelectItem key={g.grupo} value={g.grupo}>
                    {tituloGrupoProceso(g.grupo)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="filtro-proceso">Proceso</Label>
            <Select
              value={filtroProceso || "todos"}
              onValueChange={(valor) => setFiltroProceso(valor === "todos" ? "" : valor)}
              disabled={procesosDelGrupo.length === 0}
            >
              <SelectTrigger id="filtro-proceso" className="h-11 w-full text-sm">
                <SelectValue placeholder="Todos los procesos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los procesos</SelectItem>
                {procesosDelGrupo.map((p) => (
                  <SelectItem key={p.codigo} value={p.codigo}>
                    {p.etiqueta}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="filtro-estado">Estado</Label>
            <Select value={filtroEstado} onValueChange={(valor) => setFiltroEstado(valor as FiltroEstado)}>
              <SelectTrigger id="filtro-estado" className="h-11 w-full text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FILTROS_ESTADO.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.etiqueta} ({conteos[f.id]})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </BarraFiltros>

        {grupoActivo === "punto_cuenta" && catalogo && puedeConfigurarPuntoCuenta ? (
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="outline" className="group min-h-11 w-full justify-between bg-card">
                <span className="flex items-center gap-2">
                  <ListFilter className="size-4 text-primary" aria-hidden />
                  Configurar procesos del Punto de Cuenta
                </span>
                <ChevronDown
                  className="size-4 transition-transform group-data-[state=open]:rotate-180"
                  aria-hidden
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <PanelProcesosPuntoCuenta procesos={procesosDelGrupo} />
            </CollapsibleContent>
          </Collapsible>
        ) : null}

        <Card className="border-border/60 shadow-sm">
          <CardHeader className="flex flex-col gap-3 border-b bg-muted/20 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle className="text-base font-semibold">Biblioteca de plantillas</CardTitle>
              <CardDescription className="text-xs">
                {cargando
                  ? "Cargando la biblioteca…"
                  : `${conteos.todas} en total · ${conteos.activas} activas · ${conteos.borrador} borradores · ${conteos.inactivas} inactivas`}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <ArrowDownWideNarrow className="size-4 text-muted-foreground" aria-hidden />
              <Label htmlFor="orden-lista" className="text-xs font-normal text-muted-foreground">
                Ordenar
              </Label>
              <Select value={orden} onValueChange={(valor) => setOrden(valor as OrdenLista)}>
                <SelectTrigger id="orden-lista" className="h-10 w-[11.5rem] text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nombre">Nombre (A–Z)</SelectItem>
                  <SelectItem value="reciente">Última actualización</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {cargando ? (
              <div className="divide-y" aria-hidden>
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-4">
                    <Skeleton className="size-9 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/3" />
                      <Skeleton className="h-3 w-1/5" />
                    </div>
                    <Skeleton className="h-7 w-24" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="p-6">
                <VistaError mensaje="No se pudo cargar la biblioteca de plantillas." onReintentar={() => void recargar()} />
              </div>
            ) : plantillas.length === 0 ? (
              <div className="p-6">
                <VistaVacia
                  titulo="Aún no hay plantillas de documentos"
                  descripcion="Cree una plantilla para generar documentos con los datos del sistema: un formulario propio de CONATEL o un formato de terceros sobre su PDF."
                  accion={
                    puedeGestionar && catalogo ? (
                      <Button onClick={() => abrirCreacion()} className="min-h-11">
                        <FilePlus2 aria-hidden /> Crear la primera plantilla
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : visibles.length === 0 ? (
              <div className="p-6">
                <VistaVacia
                  titulo="Ninguna plantilla coincide con los filtros"
                  descripcion="Ajuste la búsqueda o el estado; también puede limpiar todos los filtros."
                  accion={
                    <Button type="button" variant="outline" onClick={limpiarFiltros} className="min-h-11">
                      Limpiar filtros
                    </Button>
                  }
                />
              </div>
            ) : esEscritorio ? (
              <TablaDesplegable etiqueta="Plantillas de documentos">
                <table className="w-full min-w-[940px] text-left text-sm">
                  <caption className="sr-only">Plantillas de documentos</caption>
                  <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="w-[35%] px-4 py-3 font-semibold">Plantilla</th>
                      <th scope="col" className="w-[17%] px-4 py-3 font-semibold">Proceso</th>
                      <th scope="col" className="w-[18%] px-4 py-3 font-semibold">Tipo</th>
                      <th scope="col" className="w-[12%] px-4 py-3 font-semibold">Estado</th>
                      <th scope="col" className="w-[11%] px-4 py-3 font-semibold">Actualizada</th>
                      <th scope="col" className="w-[7%] px-4 py-3 text-right font-semibold">
                        <span className="sr-only">Acciones</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((p) => {
                      const estado = estadoCompacto(p);
                      return (
                        <tr key={p.id} className="border-b align-top last:border-0 hover:bg-muted/40">
                          <td className="px-4 py-3">
                            <div className="flex items-start gap-3">
                              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10">
                                <IconoTipo modo={p.modo} className="size-4 text-primary" />
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium leading-5 text-foreground">{p.nombre}</p>
                                <p className="font-mono text-xs text-muted-foreground">{p.codigo}</p>
                                {p.descripcion ? (
                                  /* Resumen secundario: solo en pantallas anchas para aligerar la tabla. */
                                  <p
                                    className="mt-1 hidden max-w-[42ch] truncate text-xs text-muted-foreground xl:block"
                                    title={p.descripcion}
                                  >
                                    {p.descripcion}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline" className="max-w-[15rem] whitespace-normal text-left font-normal">
                              {p.proceso_etiqueta || p.proceso}
                            </Badge>
                            {p.grupo ? (
                              <p className="mt-1 text-xs text-muted-foreground">{tituloGrupoProceso(p.grupo)}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className="flex items-center gap-1.5 whitespace-nowrap">
                              <IconoTipo modo={p.modo} className="size-4 text-muted-foreground" />
                              {ETIQUETA_MODO[p.modo]}
                            </span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              Firma: {FIRMANTE_CORTO[p.firmante]}
                              {p.requiere_firma_clic ? " · por clic" : ""}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge texto={estado.texto} tono={estado.tono} icono={estado.icono} />
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-3 text-sm text-muted-foreground"
                            title={formatearFecha(p.actualizada_en)}
                          >
                            {fechaCorta(p.actualizada_en)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <Button asChild size="sm" variant="outline" className="h-9">
                                <Link href={`${RUTA_DOCUMENTOS}/${p.id}`}>
                                  <Pencil aria-hidden /> {puedeGestionar ? "Editar" : "Abrir"}
                                </Link>
                              </Button>
                              {puedeGestionar ? (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="size-9"
                                      aria-label={`Más acciones de ${p.nombre}`}
                                    >
                                      <MoreHorizontal aria-hidden />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                      className="min-h-11"
                                      disabled={trabajando === p.id}
                                      onSelect={() => void duplicar(p)}
                                    >
                                      <Copy aria-hidden /> Duplicar
                                    </DropdownMenuItem>
                                    {estaPublicada(p) ? (
                                      <DropdownMenuItem
                                        className="min-h-11"
                                        disabled={trabajando === p.id}
                                        onSelect={() => setAActivar(p)}
                                      >
                                        <Power aria-hidden /> {p.activa ? "Desactivar" : "Activar"}
                                      </DropdownMenuItem>
                                    ) : null}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TablaDesplegable>
            ) : (
              <ul className="divide-y">
                {visibles.map((p) => {
                  const estado = estadoCompacto(p);
                  return (
                    <li key={p.id} className="flex flex-col gap-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10">
                            <IconoTipo modo={p.modo} className="size-4 text-primary" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium leading-5 text-foreground">{p.nombre}</p>
                            <p className="font-mono text-xs text-muted-foreground">{p.codigo}</p>
                          </div>
                        </div>
                        <StatusBadge texto={estado.texto} tono={estado.tono} icono={estado.icono} />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="max-w-full whitespace-normal text-left font-normal">
                          {p.proceso_etiqueta || p.proceso}
                        </Badge>
                        <Badge variant="secondary" className="font-normal">
                          {ETIQUETA_MODO[p.modo]}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Firma: {ETIQUETA_FIRMANTE[p.firmante]}
                        {p.requiere_firma_clic ? " (por clic)" : ""} · Actualizada: {fechaCorta(p.actualizada_en)}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button asChild size="sm" variant="outline" className="min-h-11 flex-1">
                          <Link href={`${RUTA_DOCUMENTOS}/${p.id}`}>
                            <Pencil aria-hidden /> {puedeGestionar ? "Editar" : "Abrir"}
                          </Link>
                        </Button>
                        {puedeGestionar ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-11"
                                aria-label={`Más acciones de ${p.nombre}`}
                              >
                                <MoreHorizontal aria-hidden />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                className="min-h-11"
                                disabled={trabajando === p.id}
                                onSelect={() => void duplicar(p)}
                              >
                                <Copy aria-hidden /> Duplicar
                              </DropdownMenuItem>
                              {estaPublicada(p) ? (
                                <DropdownMenuItem
                                  className="min-h-11"
                                  disabled={trabajando === p.id}
                                  onSelect={() => setAActivar(p)}
                                >
                                  <Power aria-hidden /> {p.activa ? "Desactivar" : "Activar"}
                                </DropdownMenuItem>
                              ) : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <CrearPlantillaDialog
        key={procesoNueva ?? "sin-proceso"}
        abierto={creando}
        procesos={procesos}
        procesoInicial={procesoNueva}
        codigosExistentes={plantillas.map((p) => p.codigo)}
        onCerrar={() => setCreando(false)}
        onCreada={(p) => {
          setCreando(false);
          void recargar();
          router.push(`${RUTA_DOCUMENTOS}/${p.id}`);
        }}
      />

      <AlertDialog open={aActivar !== null} onOpenChange={(v) => !v && setAActivar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{aActivar?.activa ? "Desactivar plantilla" : "Activar plantilla"}</AlertDialogTitle>
            <AlertDialogDescription>
              {aActivar?.activa
                ? `«${aActivar?.nombre}» dejará de ofrecerse para generar documentos nuevos. Los ya generados no cambian.`
                : `«${aActivar?.nombre}» se usará para generar documentos nuevos con su última versión publicada.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarActivacion}>
              {aActivar?.activa ? "Desactivar" : "Activar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageLayout>
  );
}
