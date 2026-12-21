"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { AlertTriangle, Info, Loader2, RotateCcw, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { limpiarTextoMotivo, validarTextoMotivo } from "@/shared/domain/validation/motivo";
import { Combobox, type ComboboxOption } from "@/shared/ui/components/combobox";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Paginador } from "@/modules/captacion/ui/components/paginador";
import { useHijos, type Item } from "@/modules/captacion/ui/components/catalogos-cargo";
import {
  getDenominacionesAction,
  getDenominacionesEspecificasAction,
  getDependenciasAction,
  getDireccionesGeneralesAction,
  getDireccionesLineaAction,
  getCoordinacionesAction,
  getTiposNominaAction,
} from "@/modules/cargos/infrastructure/actions/cargos-actions";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import {
  opcionesDeFiltro,
  type FilaVacante,
  type OpcionFiltro,
  type PaginaVacantes,
  type ResultadoAccion,
} from "../../domain/solicitud";
import type { FiltrosVacantes } from "../../domain/solicitud";

export interface PropuestaParaVacantes {
  cargoId: number | null;
  cargoEspecificoId?: number | null;
  tipoNominaId?: number | null;
  dependenciaId: number | null;
  direccionGeneralId: number | null;
  direccionLineaId?: number | null;
  coordinacionId?: number | null;
}

interface Props {
  titulo: string;
  /** Carga las vacantes del expediente con los filtros dados. */
  cargar: (filtros: FiltrosVacantes) => Promise<ResultadoAccion<PaginaVacantes>>;
  /** Reserva el puesto elegido; devuelve el error en español o `null` si salió bien. */
  onReservar: (puestoId: number, motivo?: string) => Promise<string | null>;
  onCerrar: () => void;
  /** Distingue la caché de cada expediente y de cada módulo que usa este panel. */
  claveCache?: string;
  /** El expediente no trae cargo ni oficina propuestos (Captación sin Presupuesto): se busca entre todas las vacantes. */
  sinPropuesta?: boolean;
  /** Cargo/oficina de la propuesta: si la plaza elegida difiere, se advierte y se pide confirmación con motivo. */
  propuesta?: PropuestaParaVacantes;
}

const TAMANO = 6;

type ClaveFiltro =
  | "cargo"
  | "cargoEspecifico"
  | "tipoNomina"
  | "dependencia"
  | "oficina"
  | "direccionLinea"
  | "coordinacion";
type Seleccion = Partial<Record<ClaveFiltro, number>>;

const ETIQUETAS: Record<ClaveFiltro, string> = {
  cargo: "Cargo",
  cargoEspecifico: "Cargo específico",
  tipoNomina: "Tipo de nómina",
  dependencia: "Dependencia",
  oficina: "Dirección general / Oficina",
  direccionLinea: "Dirección de línea",
  coordinacion: "Coordinación",
};

function useRetraso<T>(valor: T, ms: number): T {
  const [retrasado, setRetrasado] = useState(valor);
  useEffect(() => {
    const t = window.setTimeout(() => setRetrasado(valor), ms);
    return () => window.clearTimeout(t);
  }, [valor, ms]);
  return retrasado;
}

function fusionarOpciones(
  previas: Record<ClaveFiltro, OpcionFiltro[]>,
  filas: readonly FilaVacante[],
): Record<ClaveFiltro, OpcionFiltro[]> {
  const siguiente = { ...previas };
  for (const clave of Object.keys(ETIQUETAS) as ClaveFiltro[]) {
    const campo = clave === "oficina" ? "direccionGeneral" : clave;
    const mapa = new Map(previas[clave].map((o) => [o.id, o]));
    for (const o of opcionesDeFiltro(filas, campo)) mapa.set(o.id, o);
    siguiente[clave] = [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }
  return siguiente;
}

function aOpcionesFiltro(items: readonly OpcionFiltro[], vacio: string): ComboboxOption[] {
  const vistos = new Map<string, string>();
  for (const it of items) {
    if (it.id !== null && it.nombre) vistos.set(String(it.id), it.nombre);
  }
  const opciones = [...vistos.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
  return [{ value: "", label: vacio }, ...opciones];
}

function normalizarItems(items: readonly Item[] | undefined): OpcionFiltro[] {
  return (items ?? []).map((i) => ({ id: i.id, nombre: i.nombre }));
}

/**
 * Panel con los puestos vacantes compatibles con la propuesta. Sin filtros rige la propuesta; al elegir un
 * filtro la búsqueda pasa a ser la que usted indica (el servidor lo avisa en `deLaPropuesta`).
 */
export function DialogoVacantes({
  titulo,
  cargar,
  onReservar,
  onCerrar,
  claveCache = "presupuesto",
  sinPropuesta = false,
  propuesta,
}: Props) {
  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState<Seleccion>({});
  const [verTodas, setVerTodas] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [reservando, setReservando] = useState<number | null>(null);
  const [errorReserva, setErrorReserva] = useState<string | null>(null);
  // Filtros con opciones de catálogo; se acumulan las filas como respaldo si algún catálogo no carga.
  const [opciones, setOpciones] = useState<Record<ClaveFiltro, OpcionFiltro[]>>({
    cargo: [],
    cargoEspecifico: [],
    tipoNomina: [],
    dependencia: [],
    oficina: [],
    direccionLinea: [],
    coordinacion: [],
  });
  const [catalogoCat, setCatalogoCat] = useState<{
    cargos: Item[];
    especificos: Item[];
    nominas: Item[];
    dependencias: Item[];
  } | null>(null);
  const [confirmacion, setConfirmacion] = useState<FilaVacante | null>(null);
  const [motivo, setMotivo] = useState("");
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [intentoConfirmar, setIntentoConfirmar] = useState(false);

  const q = useRetraso(busqueda.trim(), 350);

  useEffect(() => {
    let activo = true;
    // Cada catálogo puede tener un permiso distinto: si uno falla (p. ej. catalogos.ver en Presupuesto),
    // se conservan los demás y las opciones de las filas siguen sirviendo como respaldo.
    Promise.allSettled([
      getDenominacionesAction(),
      getDenominacionesEspecificasAction(),
      getTiposNominaAction(),
      getDependenciasAction(),
    ]).then(([rCargos, rEspecificos, rNominas, rDependencias]) => {
      if (!activo) return;
      const valor = <T,>(r: PromiseSettledResult<T[]>): T[] =>
        r.status === "fulfilled" ? r.value : [];
      setCatalogoCat({
        cargos: valor(rCargos),
        especificos: valor(rEspecificos),
        nominas: valor(rNominas),
        dependencias: valor(rDependencias),
      });
    });
    return () => {
      activo = false;
    };
  }, []);

  const generales = useHijos(seleccion.dependencia ?? null, getDireccionesGeneralesAction);
  const lineas = useHijos(seleccion.oficina ?? null, getDireccionesLineaAction);
  const coordinaciones = useHijos(seleccion.direccionLinea ?? null, getCoordinacionesAction);

  const filtros: FiltrosVacantes = {
    ...seleccion,
    ...(verTodas &&
    !seleccion.cargo &&
    !seleccion.cargoEspecifico &&
    !seleccion.tipoNomina &&
    !seleccion.dependencia &&
    !seleccion.oficina &&
    !seleccion.direccionLinea &&
    !seleccion.coordinacion
      ? { todas: true }
      : {}),
    q,
    pagina,
    tamano: TAMANO,
  };

  const { data, error, isLoading, isValidating, mutate } = useSWR(
    ["vacantes", claveCache, q, seleccion, verTodas, pagina],
    async () => {
      const r = await cargar(filtros);
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
    {
      keepPreviousData: true,
      revalidateOnFocus: false,
      onSuccess: (pagina) => setOpciones((previas) => fusionarOpciones(previas, pagina.resultados)),
    },
  );

  const hayFiltros =
    Boolean(busqueda.trim()) || Object.values(seleccion).some((v) => v !== undefined) || verTodas;
  const haySeleccion = Object.values(seleccion).some((v) => v !== undefined);
  const defaultCargo =
    sinPropuesta || verTodas || haySeleccion ? "Cualquier cargo" : "Cargo de la propuesta";

  function limpiar() {
    setBusqueda("");
    setSeleccion({});
    setVerTodas(false);
    setPagina(1);
  }

  function cambiarFiltro(clave: ClaveFiltro, valor: string) {
    const numero = valor ? Number(valor) : undefined;
    setSeleccion((previo) => {
      const siguiente: Seleccion = { ...previo, [clave]: numero };
      if (clave === "dependencia") {
        delete siguiente.oficina;
        delete siguiente.direccionLinea;
        delete siguiente.coordinacion;
      }
      if (clave === "oficina") {
        delete siguiente.direccionLinea;
        delete siguiente.coordinacion;
      }
      if (clave === "direccionLinea") delete siguiente.coordinacion;
      return siguiente;
    });
    setVerTodas(false);
    setPagina(1);
  }

  function coincideConPropuesta(fila: FilaVacante): boolean {
    if (!propuesta) return true;
    const pares: [number | null | undefined, number | null][] = [
      [propuesta.cargoId, fila.cargo.id],
      [propuesta.cargoEspecificoId, fila.cargoEspecifico.id],
      [propuesta.tipoNominaId, fila.tipoNomina.id],
      [propuesta.dependenciaId, fila.dependencia.id],
      [propuesta.direccionGeneralId, fila.direccionGeneral.id],
      [propuesta.direccionLineaId, fila.direccionLinea.id],
      [propuesta.coordinacionId, fila.coordinacion.id],
    ];
    return pares.every(
      ([esperado, real]) => esperado === null || esperado === undefined || esperado === real,
    );
  }

  async function reservar(fila: FilaVacante, motivoDiferencia?: string) {
    setReservando(fila.id);
    setErrorReserva(null);
    setErrorConfirmacion(null);
    const e = await onReservar(fila.id, motivoDiferencia);
    setReservando(null);
    if (e) {
      if (confirmacion) setErrorConfirmacion(e);
      else setErrorReserva(e);
      void mutate();
      return;
    }
    setConfirmacion(null);
    setMotivo("");
  }

  function intentarReservar(fila: FilaVacante) {
    if (fila.reservaPropia) return;
    if (!coincideConPropuesta(fila)) {
      setConfirmacion(fila);
      setMotivo("");
      setErrorConfirmacion(null);
      setIntentoConfirmar(false);
      return;
    }
    void reservar(fila);
  }

  function confirmarReservaDiferente() {
    if (!confirmacion) return;
    setIntentoConfirmar(true);
    if (validarTextoMotivo(motivo, { min: 3 })) return;
    void reservar(confirmacion, motivo.trim());
  }

  const errorMotivoDiferencia = validarTextoMotivo(motivo, { min: 3 });

  const filas = data?.resultados ?? [];
  const cargosCatalogo = normalizarItems(catalogoCat?.cargos);
  const especificosCatalogo = normalizarItems(catalogoCat?.especificos);
  const nominasCatalogo = normalizarItems(catalogoCat?.nominas);
  const dependenciasCatalogo = normalizarItems(catalogoCat?.dependencias);
  const opcionesCargo = aOpcionesFiltro(
    cargosCatalogo.length ? cargosCatalogo : opciones.cargo,
    defaultCargo,
  );
  const opcionesEspecifico = aOpcionesFiltro(
    especificosCatalogo.length ? especificosCatalogo : opciones.cargoEspecifico,
    "Cualquier cargo específico",
  );
  const opcionesNomina = aOpcionesFiltro(
    nominasCatalogo.length ? nominasCatalogo : opciones.tipoNomina,
    "Cualquier tipo de nómina",
  );
  const opcionesDependencia = aOpcionesFiltro(
    dependenciasCatalogo.length ? dependenciasCatalogo : opciones.dependencia,
    "Cualquier dependencia",
  );
  const opcionesOficina = aOpcionesFiltro(
    generales.items.length ? normalizarItems(generales.items) : opciones.oficina,
    "Cualquier dirección general",
  );
  const opcionesLinea = aOpcionesFiltro(
    lineas.items.length ? normalizarItems(lineas.items) : opciones.direccionLinea,
    "Cualquier dirección de línea",
  );
  const opcionesCoordinacion = aOpcionesFiltro(
    coordinaciones.items.length ? normalizarItems(coordinaciones.items) : opciones.coordinacion,
    "Cualquier coordinación",
  );

  const etiquetasPorClave: Record<ClaveFiltro, ComboboxOption[]> = useMemo(
    () => ({
      cargo: opcionesCargo,
      cargoEspecifico: opcionesEspecifico,
      tipoNomina: opcionesNomina,
      dependencia: opcionesDependencia,
      oficina: opcionesOficina,
      direccionLinea: opcionesLinea,
      coordinacion: opcionesCoordinacion,
    }),
    [
      opcionesCargo,
      opcionesEspecifico,
      opcionesNomina,
      opcionesDependencia,
      opcionesOficina,
      opcionesLinea,
      opcionesCoordinacion,
    ],
  );

  return (
    <>
      <Dialog open onOpenChange={(a) => (!a && reservando === null ? onCerrar() : undefined)}>
        <DialogContent className="max-h-[92vh] sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            <DialogDescription>
              {sinPropuesta
                ? "Puestos vacantes libres. Busque por código o filtre por cargo y unidad para encontrar el adecuado."
                : data?.deLaPropuesta === false
                  ? "Búsqueda personalizada: se muestran los puestos vacantes que coinciden con sus filtros."
                  : "Puestos vacantes compatibles con el cargo y la oficina que propuso Captación. Si elige una plaza distinta, se le pedirá confirmarla."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
            <div className="relative">
              <Label htmlFor="buscar-vacante" className="sr-only">
                Buscar puesto
              </Label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="buscar-vacante"
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setPagina(1);
                }}
                placeholder="Buscar por código, cargo o unidad…"
                className="pl-9"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(ETIQUETAS) as ClaveFiltro[]).map((clave) => {
                const deshabilitado =
                  clave === "oficina"
                    ? !seleccion.dependencia
                    : clave === "direccionLinea"
                      ? !seleccion.oficina
                      : clave === "coordinacion"
                        ? !seleccion.direccionLinea
                        : false;
                return (
                  <div key={clave} className="flex min-w-0 flex-col gap-1">
                    <Label htmlFor={`filtro-${clave}`} className="text-xs">
                      {ETIQUETAS[clave]}
                    </Label>
                    <Combobox
                      id={`filtro-${clave}`}
                      options={deshabilitado ? [] : etiquetasPorClave[clave]}
                      value={seleccion[clave] !== undefined ? String(seleccion[clave]) : ""}
                      onChange={(v) => cambiarFiltro(clave, v)}
                      placeholder={
                        deshabilitado
                          ? clave === "oficina"
                            ? "Elija primero la dependencia"
                            : clave === "direccionLinea"
                              ? "Elija primero la dirección general"
                              : "Elija primero la dirección de línea"
                          : (etiquetasPorClave[clave][0]?.label ?? "Todos")
                      }
                      searchPlaceholder={`Buscar ${ETIQUETAS[clave].toLowerCase()}…`}
                      emptyText="Sin resultados."
                      disabled={deshabilitado}
                    />
                  </div>
                );
              })}
            </div>
            {hayFiltros ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={limpiar} className="w-fit">
                  <RotateCcw aria-hidden />{" "}
                  {sinPropuesta ? "Quitar los filtros" : "Volver a la propuesta"}
                </Button>
                {!sinPropuesta && (haySeleccion || Boolean(q)) && !verTodas ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setBusqueda("");
                      setSeleccion({});
                      setVerTodas(true);
                      setPagina(1);
                    }}
                    className="w-fit"
                  >
                    Ver todas las vacantes
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          {errorReserva ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {errorReserva}
            </p>
          ) : null}

          {isLoading ? (
            <VistaCargando mensaje="Buscando puestos vacantes…" />
          ) : error ? (
            <VistaError
              mensaje={
                error instanceof Error ? error.message : "No fue posible cargar los puestos."
              }
              onReintentar={() => void mutate()}
            />
          ) : filas.length === 0 ? (
            <VistaVacia
              titulo="No hay puestos vacantes con estos criterios"
              descripcion={
                sinPropuesta
                  ? hayFiltros
                    ? "Pruebe con otro filtro o quite los filtros."
                    : "No hay puestos vacantes libres: todos pueden estar reservados para otros expedientes."
                  : hayFiltros
                    ? "Pruebe con otro filtro, vuelva a la propuesta o busque en todas las vacantes."
                    : "No hay puestos vacantes libres para esta propuesta. Pruebe buscar en todas las vacantes o ampliar los filtros."
              }
              accion={
                hayFiltros ? (
                  <Button type="button" variant="outline" onClick={limpiar}>
                    <RotateCcw aria-hidden />{" "}
                    {sinPropuesta ? "Quitar filtros" : "Volver a la propuesta"}
                  </Button>
                ) : !sinPropuesta ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setVerTodas(true);
                      setPagina(1);
                    }}
                  >
                    Ver todas las vacantes
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="hidden overflow-hidden rounded-lg border md:block">
                <table className="w-full text-left" aria-label="Puestos vacantes">
                  <thead className="border-b bg-muted/50 text-sm text-muted-foreground">
                    <tr>
                      <th scope="col" className="p-3 font-semibold">
                        Código
                      </th>
                      <th scope="col" className="p-3 font-semibold">
                        Cargo
                      </th>
                      <th scope="col" className="p-3 font-semibold">
                        Unidad
                      </th>
                      <th scope="col" className="p-3">
                        <span className="sr-only">Acción</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((f) => (
                      <tr key={f.id} data-testid="fila-vacante" className="border-b last:border-0">
                        <td className="p-3 align-top font-mono text-sm font-semibold">
                          {f.codigo}
                        </td>
                        <td className="p-3 align-top text-sm">
                          <p className="font-medium">{f.cargo.nombre}</p>
                          {[f.cargoEspecifico.nombre, f.tipoNomina.nombre].filter(Boolean).length >
                          0 ? (
                            <p className="text-xs text-muted-foreground">
                              {[f.cargoEspecifico.nombre, f.tipoNomina.nombre]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          ) : null}
                          {!coincideConPropuesta(f) && !f.reservaPropia ? (
                            <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-warning">
                              <AlertTriangle className="size-3.5" aria-hidden /> Distinta a la
                              propuesta
                            </p>
                          ) : null}
                        </td>
                        <td className="p-3 align-top text-sm text-muted-foreground">
                          {unidadDe(f)}
                        </td>
                        <td className="p-3 align-top text-right">
                          <BotonReservar
                            fila={f}
                            reservando={reservando}
                            onReservar={intentarReservar}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col gap-3 md:hidden" aria-label="Puestos vacantes">
                {filas.map((f) => (
                  <li
                    key={f.id}
                    data-testid="fila-vacante"
                    className="flex flex-col gap-2 rounded-xl border bg-card p-4"
                  >
                    <p className="font-mono font-bold">{f.codigo}</p>
                    <p className="text-sm font-medium">{f.cargo.nombre}</p>
                    {[f.cargoEspecifico.nombre, f.tipoNomina.nombre].filter(Boolean).length > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {[f.cargoEspecifico.nombre, f.tipoNomina.nombre]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    <p className="text-sm text-muted-foreground">{unidadDe(f)}</p>
                    {!coincideConPropuesta(f) && !f.reservaPropia ? (
                      <p className="inline-flex items-center gap-1 text-xs font-medium text-warning">
                        <AlertTriangle className="size-3.5" aria-hidden /> Distinta a la propuesta
                      </p>
                    ) : null}
                    <BotonReservar
                      fila={f}
                      reservando={reservando}
                      onReservar={intentarReservar}
                      bloque
                    />
                  </li>
                ))}
              </ul>
              <Paginador
                pagina={data?.pagina ?? 1}
                totalPaginas={data?.totalPaginas ?? 1}
                total={data?.total ?? 0}
                cargando={isValidating}
                onPagina={setPagina}
              />
            </div>
          )}
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Los filtros usan los catálogos de cargos y de la estructura organizativa; siempre
            encontrará opciones aunque la búsqueda inicial no devuelva resultados.
          </p>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmacion !== null}
        onOpenChange={(abierto) => {
          if (!abierto && reservando === null) {
            setConfirmacion(null);
            setErrorConfirmacion(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-warning" aria-hidden /> La plaza reservada
              difiere de la propuesta
            </AlertDialogTitle>
            <AlertDialogDescription>
              Está a punto de reservar una plaza con un cargo u oficina distinto al de la propuesta
              de Captación. A partir de la reserva, Presupuesto, Dirección General y la contratación
              usarán la plaza reservada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirmacion ? (
            <div className="flex flex-col gap-3 text-sm">
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="font-semibold">Plaza nueva</p>
                <p className="font-mono text-xs text-muted-foreground">{confirmacion.codigo}</p>
                <p className="mt-1">{confirmacion.cargo.nombre}</p>
                <p className="text-muted-foreground">{unidadDe(confirmacion)}</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="motivo-reserva-diferente">Motivo de la diferencia *</Label>
                <Textarea
                  id="motivo-reserva-diferente"
                  value={motivo}
                  onChange={(e) => setMotivo(limpiarTextoMotivo(e.target.value))}
                  maxLength={500}
                  placeholder="Explique por qué se reserva una plaza distinta a la propuesta. Quedará en la auditoría."
                  className="min-h-20"
                  aria-invalid={intentoConfirmar && Boolean(errorMotivoDiferencia)}
                  aria-describedby="motivo-reserva-diferente-ayuda"
                />
                <p
                  id="motivo-reserva-diferente-ayuda"
                  className={
                    intentoConfirmar && errorMotivoDiferencia
                      ? "text-sm text-danger"
                      : "text-sm text-muted-foreground"
                  }
                >
                  {intentoConfirmar && errorMotivoDiferencia
                    ? errorMotivoDiferencia
                    : "Obligatorio. Se registra para auditoría y para que quede claro por qué cambió la plaza."}
                </p>
              </div>
              {errorConfirmacion ? (
                <p
                  role="alert"
                  className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
                >
                  {errorConfirmacion}
                </p>
              ) : null}
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={reservando !== null}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              disabled={reservando !== null}
              onClick={(e) => {
                e.preventDefault();
                confirmarReservaDiferente();
              }}
            >
              {reservando !== null ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Reservar plaza distinta
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function unidadDe(f: FilaVacante): string {
  return (
    [
      f.direccionGeneral.nombre,
      f.direccionLinea.nombre,
      f.coordinacion.nombre,
      f.dependencia.nombre,
    ]
      .filter(Boolean)
      .join(" › ") || "—"
  );
}

function BotonReservar({
  fila,
  reservando,
  onReservar,
  bloque = false,
}: {
  fila: FilaVacante;
  reservando: number | null;
  onReservar: (f: FilaVacante) => void;
  bloque?: boolean;
}) {
  if (fila.reservaPropia) {
    return (
      <span className="text-sm font-semibold text-success">Reservado para este expediente</span>
    );
  }
  return (
    <Button
      type="button"
      size="sm"
      className={bloque ? "w-full" : undefined}
      disabled={reservando !== null}
      aria-label={`Reservar el puesto ${fila.codigo}`}
      onClick={() => onReservar(fila)}
    >
      {reservando === fila.id ? <Loader2 className="animate-spin" aria-hidden /> : null}
      Reservar
    </Button>
  );
}
