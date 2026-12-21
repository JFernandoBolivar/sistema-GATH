"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import useSWR from "swr";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  Ban,
  BarChart3,
  CalendarClock,
  DoorClosed,
  DoorOpen,
  ListFilter,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarraFiltros, type FiltroActivoChip } from "@/shared/ui/components/barra-filtros";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Label } from "@/shared/ui/components/label";
import { PageHeader } from "@/shared/ui/components/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { TablaDesplegable } from "@/shared/ui/components/tabla-desplegable";
import { Textarea } from "@/shared/ui/components/textarea";
import { limpiarTextoMotivo, validarTextoMotivo } from "@/shared/domain/validation/motivo";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { useDebouncedValor } from "@/shared/hooks/use-debounced-valor";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import type {
  AlcanceDTO,
  DatosProcesoDTO,
  ProcesoDTO,
} from "../../../application/dtos/proceso-dto";
import {
  CODIGOS_SECCION_ORDENADOS,
  nombreSeccion,
} from "../../../domain/value-objects/campos-seccion";
import {
  abrirProcesoAction,
  anularProcesoAction,
  cerrarProcesoAction,
  crearProcesoAction,
  editarProcesoAction,
  eliminarProcesoAction,
  listarProcesosAction,
} from "../../../infrastructure/actions/procesos-actions";
import { OPCIONES_ESTADO_PROCESO, PRESENTACION_PROCESO } from "./estado-proceso-ui";
import { formatearFecha } from "./formato";
import { DialogoProrrogas } from "./dialogo-prorrogas";
import { FormularioProceso } from "./formulario-proceso";

type Dialogo =
  | { tipo: "form"; proceso: ProcesoDTO | null }
  | { tipo: "prorrogas"; proceso: ProcesoDTO }
  | { tipo: "eliminar"; proceso: ProcesoDTO }
  | { tipo: "anular"; proceso: ProcesoDTO }
  | null;

const LIMITE = 10;

export default function ProcesosPage() {
  const { data: sesion } = useSession();
  const gestiona = tienePermiso(
    sesion?.user.permisos,
    "bienestar.gestionar_procesos_actualizacion",
  );
  const prorroga = tienePermiso(sesion?.user.permisos, "bienestar.prorrogar_proceso_actualizacion");
  const [estado, setEstado] = useState("");
  const [qTexto, setQTexto] = useState("");
  const [offset, setOffset] = useState(0);
  const q = useDebouncedValor(qTexto, 350);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [erroresServidor, setErroresServidor] = useState<Record<string, string[]> | undefined>(
    undefined,
  );
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [pendiente, iniciar] = useTransition();
  const esMovil = useMediaQuery("(max-width: 767px)");

  const { data, error, isLoading, mutate } = useSWR(
    ["procesos-actualizacion", estado, q, offset],
    async () => {
      const res = await listarProcesosAction({ estado, q, limit: LIMITE, offset });
      if (!res.ok) throw new Error(res.mensaje);
      return res.datos;
    },
    { keepPreviousData: true },
  );

  function ejecutar(fn: () => Promise<{ ok: boolean; mensaje: string }>) {
    iniciar(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error(res.mensaje);
        return;
      }
      toast.success(res.mensaje);
      setDialogo(null);
      void mutate();
    });
  }

  function guardar(datos: Partial<DatosProcesoDTO>) {
    const proceso = dialogo?.tipo === "form" ? dialogo.proceso : null;
    iniciar(async () => {
      const res = proceso
        ? await editarProcesoAction(proceso.id, datos)
        : await crearProcesoAction(datos as DatosProcesoDTO);
      if (!res.ok) {
        toast.error(res.mensaje);
        setErroresServidor(res.errores);
        return;
      }
      toast.success(res.mensaje);
      setErroresServidor(undefined);
      setDialogo(null);
      void mutate();
    });
  }

  function estadoProceso(p: ProcesoDTO) {
    const presentacion = PRESENTACION_PROCESO[p.estado];
    return (
      <div className="flex flex-col items-start gap-1.5">
        <StatusBadge
          texto={presentacion.texto}
          tono={presentacion.tono}
          icono={presentacion.icono}
        />
        {p.prorrogas.vigentes > 0 && p.prorrogas.hasta ? (
          <StatusBadge
            texto={`Prórroga hasta ${formatearFecha(p.prorrogas.hasta)}`}
            tono="warning"
            icono={CalendarClock}
          />
        ) : null}
      </div>
    );
  }

  function accionesProceso(p: ProcesoDTO) {
    return (
      <>
        <Button asChild variant="outline" size="sm" className="min-h-11">
          <Link href={`/personal/bienestar/procesos/${p.id}`}>
            <BarChart3 aria-hidden /> Cobertura
          </Link>
        </Button>
        {gestiona && p.estado === "BORRADOR" ? (
          <Button
            type="button"
            size="sm"
            className="min-h-11"
            disabled={pendiente}
            onClick={() => ejecutar(() => abrirProcesoAction(p.id))}
          >
            <DoorOpen aria-hidden /> Abrir
          </Button>
        ) : null}
        {gestiona && p.estado === "ABIERTO" ? (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            className="min-h-11"
            disabled={pendiente}
            onClick={() => ejecutar(() => cerrarProcesoAction(p.id))}
          >
            <DoorClosed aria-hidden /> Cerrar
          </Button>
        ) : null}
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
            {gestiona && p.estado !== "CERRADO" && p.estado !== "ANULADO" ? (
              <DropdownMenuItem
                className="min-h-11"
                onSelect={() => {
                  setErroresServidor(undefined);
                  setDialogo({ tipo: "form", proceso: p });
                }}
              >
                <Pencil aria-hidden /> Editar
              </DropdownMenuItem>
            ) : null}
            {prorroga && (p.estado === "ABIERTO" || p.estado === "CERRADO") ? (
              <DropdownMenuItem
                className="min-h-11"
                onSelect={() => setDialogo({ tipo: "prorrogas", proceso: p })}
              >
                <CalendarClock aria-hidden /> Prórrogas
                {p.prorrogas.total > 0 ? ` (${p.prorrogas.total})` : ""}
              </DropdownMenuItem>
            ) : null}
            {gestiona && p.estado === "ABIERTO" ? (
              <DropdownMenuItem
                onSelect={() => {
                  setMotivoAnulacion("");
                  setDialogo({ tipo: "anular", proceso: p });
                }}
                className="min-h-11 text-danger focus:text-danger"
              >
                <Ban aria-hidden /> Anular
              </DropdownMenuItem>
            ) : null}
            {gestiona && p.estado === "BORRADOR" ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => setDialogo({ tipo: "eliminar", proceso: p })}
                  className="min-h-11 text-danger focus:text-danger"
                >
                  <Trash2 aria-hidden /> Eliminar
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </>
    );
  }

  const chips: FiltroActivoChip[] = [];
  if (qTexto.trim()) {
    chips.push({
      id: "q",
      label: "Nombre",
      valorLegible: qTexto.trim(),
      onRemover: () => {
        setQTexto("");
        setOffset(0);
      },
    });
  }
  if (estado) {
    chips.push({
      id: "estado",
      label: "Estado",
      valorLegible: OPCIONES_ESTADO_PROCESO.find((o) => o.valor === estado)?.texto ?? estado,
      onRemover: () => {
        setEstado("");
        setOffset(0);
      },
    });
  }
  const hayFiltros = chips.length > 0;

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PageHeader
        titulo="Procesos de actualización de expedientes"
        descripcion="Abra ventanas de actualización para grupos de trabajadores, gestione prórrogas y controle la cobertura."
        accion={
          gestiona ? (
            <Button
              type="button"
              className="min-h-11"
              onClick={() => {
                setErroresServidor(undefined);
                setDialogo({ tipo: "form", proceso: null });
              }}
            >
              <Plus aria-hidden /> Nuevo proceso
            </Button>
          ) : undefined
        }
      />

      <BarraFiltros
        busqueda={qTexto}
        onBusquedaChange={(valor) => {
          setQTexto(valor);
          setOffset(0);
        }}
        placeholderBusqueda="Buscar proceso por nombre…"
        totalResultados={data?.count}
        etiquetaResultados="procesos"
        hayFiltrosActivos={hayFiltros}
        onLimpiarFiltros={() => {
          setEstado("");
          setQTexto("");
          setOffset(0);
        }}
        chipsActivos={chips}
        tituloFiltrosMovil="Filtros de procesos"
        titulo="Filtrar procesos"
        descripcion="Por nombre o estado. Los filtros se aplican al instante."
        icono={ListFilter}
        columnasEscritorio={2}
      >
        <div className="space-y-1.5">
          <Label htmlFor="proc-estado">Estado</Label>
          <Select
            value={estado || "TODOS"}
            onValueChange={(valor) => {
              setEstado(valor === "TODOS" ? "" : valor);
              setOffset(0);
            }}
          >
            <SelectTrigger id="proc-estado" className="h-11 w-full text-sm">
              <SelectValue placeholder="Todos los estados" />
            </SelectTrigger>
            <SelectContent>
              {OPCIONES_ESTADO_PROCESO.map((o) => (
                <SelectItem key={o.valor || "TODOS"} value={o.valor || "TODOS"}>
                  {o.texto}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </BarraFiltros>

      <Card className="border-border/60 shadow-sm">
        <CardHeader className="border-b bg-muted/20 pb-3">
          <CardTitle className="text-base font-semibold">Procesos ({data?.count ?? 0})</CardTitle>
          <CardDescription className="text-xs">
            Vigencia, alcance, datos exigidos y estado de cada campaña.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && !data ? (
            <div className="p-8">
              <VistaCargando mensaje="Cargando procesos…" onReintentar={() => mutate()} />
            </div>
          ) : null}
          {error ? (
            <div className="p-8">
              <VistaError
                mensaje="No se pudieron cargar los procesos."
                onReintentar={() => mutate()}
              />
            </div>
          ) : null}
          {data && data.results.length === 0 ? (
            <div className="p-8">
              <VistaVacia
                titulo="No hay procesos"
                descripcion="Cree un proceso para habilitar la actualización de expedientes a un grupo de trabajadores."
              />
            </div>
          ) : null}
          {data && data.results.length > 0 && esMovil ? (
            <div className="divide-y">
              {data.results.map((p) => (
                <article key={p.id} className="flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{p.nombre}</p>
                      {p.descripcion ? (
                        <p className="mt-0.5 text-sm text-muted-foreground">{p.descripcion}</p>
                      ) : null}
                    </div>
                    {estadoProceso(p)}
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-muted-foreground">Vigencia</dt>
                      <dd>{formatearFecha(p.fecha_apertura)}</dd>
                      <dd className="text-muted-foreground">
                        hasta {formatearFecha(p.fecha_cierre)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Alcance</dt>
                      <dd>{describirAlcance(p.alcance)}</dd>
                      <dd className="text-muted-foreground">
                        {p.total_alcance
                          ? `${p.total_alcance} trabajador(es)`
                          : "Se calcula al abrir"}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-muted-foreground">Datos a actualizar</dt>
                      <dd>
                        {p.secciones.length === CODIGOS_SECCION_ORDENADOS.length
                          ? "Todos los datos"
                          : p.secciones.map(nombreSeccion).join(", ")}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2">{accionesProceso(p)}</div>
                </article>
              ))}
            </div>
          ) : null}
          {data && data.results.length > 0 && !esMovil ? (
            <TablaDesplegable etiqueta="Procesos de actualización de expedientes">
              <table className="w-full min-w-[960px] text-left text-base">
                <caption className="sr-only">Procesos de actualización de expedientes</caption>
                <thead className="border-b bg-muted text-sm">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Proceso
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Vigencia
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Alcance
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Datos a actualizar
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Estado
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((p) => (
                    <tr key={p.id} className="border-b align-top last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <p className="font-medium">{p.nombre}</p>
                        {p.descripcion ? (
                          <p className="mt-0.5 line-clamp-2 max-w-[32ch] text-sm text-muted-foreground">
                            {p.descripcion}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {formatearFecha(p.fecha_apertura)}
                        <br />
                        <span className="text-muted-foreground">
                          hasta {formatearFecha(p.fecha_cierre)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {describirAlcance(p.alcance)}
                        <span className="mt-0.5 block text-muted-foreground">
                          {p.total_alcance
                            ? `${p.total_alcance} trabajador(es)`
                            : "Se calcula al abrir"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {p.secciones.length === CODIGOS_SECCION_ORDENADOS.length
                          ? "Todos los datos"
                          : p.secciones.map(nombreSeccion).join(", ")}
                      </td>
                      <td className="px-4 py-3">{estadoProceso(p)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {accionesProceso(p)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TablaDesplegable>
          ) : null}
        </CardContent>
      </Card>

      {data && data.count > 0 ? (
        <nav
          aria-label="Paginación de procesos"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p role="status" className="text-base text-muted-foreground">
            Mostrando {offset + 1} a {Math.min(offset + LIMITE, data.count)} de {data.count}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - LIMITE))}
            >
              Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={offset + LIMITE >= data.count}
              onClick={() => setOffset(offset + LIMITE)}
            >
              Siguiente
            </Button>
          </div>
        </nav>
      ) : null}

      {dialogo?.tipo === "form" ? (
        <FormularioProceso
          proceso={dialogo.proceso}
          pendiente={pendiente}
          erroresServidor={erroresServidor}
          onCerrar={() => setDialogo(null)}
          onGuardar={guardar}
        />
      ) : null}
      {dialogo?.tipo === "prorrogas" ? (
        <DialogoProrrogas
          proceso={dialogo.proceso}
          onCerrar={() => setDialogo(null)}
          onCambio={() => void mutate()}
        />
      ) : null}
      {dialogo?.tipo === "eliminar" ? (
        <Dialog open onOpenChange={(abierto) => (!abierto ? setDialogo(null) : undefined)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Eliminar borrador</DialogTitle>
              <DialogDescription>
                Se eliminará «{dialogo.proceso.nombre}». Esta acción no se puede deshacer.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogo(null)}
                disabled={pendiente}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={pendiente}
                onClick={() => ejecutar(() => eliminarProcesoAction(dialogo.proceso.id))}
              >
                <Trash2 aria-hidden /> Eliminar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
      {dialogo?.tipo === "anular" ? (
        <Dialog open onOpenChange={(abierto) => (!abierto ? setDialogo(null) : undefined)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Anular el proceso</DialogTitle>
              <DialogDescription>
                «{dialogo.proceso.nombre}» quedará anulado y las solicitudes pendientes pasarán a
                vencidas. Las ya enviadas conservan su revisión. El historial no se borra.
              </DialogDescription>
            </DialogHeader>
            <Label htmlFor="motivo-anulacion">Motivo de la anulación</Label>
            <Textarea
              id="motivo-anulacion"
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(limpiarTextoMotivo(e.target.value))}
              rows={3}
              maxLength={500}
              placeholder="Explique por qué se anula el proceso"
            />
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogo(null)}
                disabled={pendiente}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={pendiente || Boolean(validarTextoMotivo(motivoAnulacion, { min: 5 }))}
                onClick={() => {
                  const motivo = motivoAnulacion.trim();
                  const errorMotivo = validarTextoMotivo(motivo, { min: 5 });
                  if (errorMotivo) {
                    toast.error(errorMotivo);
                    return;
                  }
                  ejecutar(() => anularProcesoAction(dialogo.proceso.id, motivo));
                }}
              >
                <Ban aria-hidden /> Anular proceso
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

function describirAlcance(alcance: AlcanceDTO): string {
  const condiciones = describirCondiciones(alcance.condiciones);
  if (alcance.todos) {
    return alcance.solo_incompletos
      ? `Todos (${condiciones}) con datos incompletos`
      : `Todos (${condiciones})`;
  }
  const partes: string[] = [];
  if (alcance.dependencias.length) partes.push(`${alcance.dependencias.length} dependencia(s)`);
  if (alcance.direcciones.length)
    partes.push(`${alcance.direcciones.length} dirección(es) general(es)`);
  if (alcance.direcciones_linea.length)
    partes.push(`${alcance.direcciones_linea.length} dirección(es) de línea`);
  if (alcance.coordinaciones.length)
    partes.push(`${alcance.coordinaciones.length} coordinación(es)`);
  if (alcance.cedulas.length) partes.push(`${alcance.cedulas.length} cédula(s)`);
  if (alcance.solo_incompletos) partes.push("solo datos incompletos");
  return `${partes.join(" · ") || "Sin alcance"} (${condiciones})`;
}

function describirCondiciones(condiciones: AlcanceDTO["condiciones"]): string {
  const activos = condiciones.includes("ACTIVO");
  const pasivos = condiciones.includes("PASIVO");
  if (activos && pasivos) return "activos y pasivos";
  if (pasivos) return "pasivos";
  if (activos) return "activos";
  return "sin condición";
}
