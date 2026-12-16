"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import useSWR from "swr";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  DoorClosed,
  DoorOpen,
  Download,
  FileText,
  GraduationCap,
  Info,
  Landmark,
  Languages,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/shared/ui/components/combobox";
import { PageHeader } from "@/shared/ui/components/page-header";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/components/select";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import {
  getCoordinacionesAction,
  getDenominacionesAction,
  getDenominacionesEspecificasAction,
  getDependenciasAction,
  getDireccionesGeneralesAction,
  getDireccionesLineaAction,
  getTiposNominaAction,
} from "@/modules/cargos/infrastructure/actions/cargos-actions";
import { aOpciones, useHijos, type Item } from "../components/catalogos-cargo";
import { SeccionMetricasPeriodo } from "../components/seccion-metricas-periodo";
import {
  CATEGORIA_REQUISITO,
  CAMPOS_REQUISITO,
  ESTADO_PERIODO,
  ETAPA_DOCUMENTO,
  OPERADORES,
  etiquetaCampoRequisito,
  textoOperadorRequisito,
  type CategoriaRequisito,
  type DatosDocumento,
  type DatosPuesto,
  type DatosRequisito,
  type DetallePeriodo,
  type DocumentoRequerido,
  type EtapaDocumento,
  type Puesto,
  type Requisito,
} from "../../domain/periodo";
import {
  abrirPeriodoAction,
  cerrarPeriodoAction,
  copiarPeriodoAction,
  crearDocumentoAction,
  crearPuestoAction,
  crearRequisitoAction,
  detallePeriodoAction,
  editarDocumentoAction,
  editarPuestoAction,
  editarRequisitoAction,
  eliminarDocumentoAction,
  eliminarPuestoAction,
  eliminarRequisitoAction,
  exportarPeriodoAction,
} from "../../infrastructure/actions/periodos-actions";

function fecha(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeStyle: "short" }).format(d);
}

/** Entrega un XLSX recibido como base64 (las Server Actions no devuelven binarios). */
function guardarXlsx(base64: string, nombre: string): void {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const PUESTO_VACIO: DatosPuesto = {
  titulo: "", codigo: "", plazas: 1, ubicacion: "", modalidad: "",
  cargoId: null, cargoEspecificoId: null, tipoNominaId: null,
  direccionGeneralId: null, direccionLineaId: null, coordinacionId: null,
  dependenciaId: null, activo: true,
};

interface CatalogosPuesto {
  cargos: Item[];
  especificos: Item[];
  nominas: Item[];
  dependencias: Item[];
}

export function FormularioPuesto({
  periodoId, puesto, onCerrar, onGuardado,
}: {
  periodoId: string; puesto: Puesto | null; onCerrar: () => void; onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosPuesto>(() => puesto ? {
    titulo: puesto.titulo, codigo: puesto.codigo, plazas: puesto.plazas, ubicacion: puesto.ubicacion,
    modalidad: puesto.modalidad, cargoId: puesto.cargoId, cargoEspecificoId: puesto.cargoEspecificoId,
    tipoNominaId: puesto.tipoNominaId, direccionGeneralId: puesto.direccionGeneralId,
    direccionLineaId: puesto.direccionLineaId, coordinacionId: puesto.coordinacionId,
    dependenciaId: puesto.dependenciaId, activo: puesto.activo,
  } : PUESTO_VACIO);
  const [cat, setCat] = useState<CatalogosPuesto | null>(null);
  const [errorCat, setErrorCat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  useEffect(() => {
    let activo = true;
    Promise.all([
      getDenominacionesAction(),
      getDenominacionesEspecificasAction(),
      getTiposNominaAction(),
      getDependenciasAction(),
    ])
      .then(([cargos, especificos, nominas, dependencias]) => {
        if (activo) setCat({ cargos, especificos, nominas, dependencias });
      })
      .catch(() => activo && setErrorCat(true));
    return () => {
      activo = false;
    };
  }, []);

  const generales = useHijos(datos.dependenciaId, getDireccionesGeneralesAction);
  const lineas = useHijos(datos.direccionGeneralId, getDireccionesLineaAction);
  const coordinaciones = useHijos(datos.direccionLineaId, getCoordinacionesAction);

  const num = (v: string): number | null => (v ? Number(v) : null);
  const cargoSeleccionado = cat?.cargos.find((c) => c.id === datos.cargoId);

  function guardar() {
    setError(null);
    if (!cat) return setError("No se han cargado los catálogos de cargos y organización. Intente nuevamente.");
    if (datos.cargoId === null) return setError("Seleccione el cargo del catálogo.");
    if (datos.dependenciaId === null) return setError("Seleccione la dependencia.");
    if (!Number.isInteger(datos.plazas) || datos.plazas < 1 || datos.plazas > 999) {
      return setError("Las plazas deben ser un número entero entre 1 y 999.");
    }
    const titulo = (cargoSeleccionado?.nombre ?? datos.titulo).trim();
    if (!titulo) return setError("El cargo seleccionado no tiene un nombre válido.");
    const datosAGuardar: DatosPuesto = {
      ...datos,
      titulo,
      codigo: (cargoSeleccionado?.codigo ?? datos.codigo).trim(),
      ubicacion: datos.ubicacion.trim(),
      modalidad: datos.modalidad.trim(),
    };
    iniciar(async () => {
      const r = puesto
        ? await editarPuestoAction(puesto.id, datosAGuardar)
        : await crearPuestoAction(periodoId, datosAGuardar);
      if (!r.ok) return setError(r.error);
      toast.success(puesto ? "Cargo actualizado." : "Cargo agregado.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{puesto ? "Editar cargo" : "Agregar cargo al período"}</DialogTitle>
          <DialogDescription>
            Elija el cargo del catálogo y la dependencia. El título del puesto se toma del cargo
            seleccionado; los demás datos son opcionales.
          </DialogDescription>
        </DialogHeader>
        {errorCat ? (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            No se pudieron cargar los catálogos de cargos y organización. Verifique su conexión o permisos e intente nuevamente.
          </p>
        ) : !cat ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Cargando catálogos…
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {puesto && puesto.cargoId === null ? (
              <p role="note" className="rounded-md border border-warning/40 bg-warning/5 p-3 text-sm">
                Este cargo se creó con texto libre. Seleccione el cargo del catálogo para guardarlo.
              </p>
            ) : null}

            <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Briefcase className="size-4.5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">Cargo y clasificación</h3>
                  <p className="text-xs text-muted-foreground">
                    Seleccione el cargo del catálogo y, si aplica, su clasificación.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pue-cargo">Cargo *</Label>
                  <Combobox
                    id="pue-cargo"
                    options={aOpciones(cat.cargos)}
                    value={datos.cargoId ? String(datos.cargoId) : ""}
                    onChange={(v) => {
                      const id = num(v);
                      const item = cat.cargos.find((c) => c.id === id);
                      setDatos((d) => ({
                        ...d,
                        cargoId: id,
                        titulo: item?.nombre ?? d.titulo,
                        codigo: item?.codigo ?? d.codigo,
                      }));
                    }}
                    placeholder="Seleccione el cargo"
                    searchPlaceholder="Buscar cargo…"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="pue-especifico">Cargo específico</Label>
                    <Combobox
                      id="pue-especifico"
                      options={aOpciones(cat.especificos)}
                      value={datos.cargoEspecificoId ? String(datos.cargoEspecificoId) : ""}
                      onChange={(v) => setDatos((d) => ({ ...d, cargoEspecificoId: num(v) }))}
                      placeholder="Opcional"
                      searchPlaceholder="Buscar cargo específico…"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="pue-nomina">Tipo de nómina</Label>
                    <Combobox
                      id="pue-nomina"
                      options={aOpciones(cat.nominas)}
                      value={datos.tipoNominaId ? String(datos.tipoNominaId) : ""}
                      onChange={(v) => setDatos((d) => ({ ...d, tipoNominaId: num(v) }))}
                      placeholder="Opcional"
                      searchPlaceholder="Buscar nómina…"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="size-4.5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">Ubicación organizativa</h3>
                  <p className="text-xs text-muted-foreground">
                    Indique la dependencia y, si aplica, la dirección y coordinación donde se desempeñará el cargo.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pue-dependencia">Dependencia *</Label>
                  <Combobox
                    id="pue-dependencia"
                    options={aOpciones(cat.dependencias)}
                    value={datos.dependenciaId ? String(datos.dependenciaId) : ""}
                    onChange={(v) =>
                      setDatos((d) => ({
                        ...d,
                        dependenciaId: num(v),
                        direccionGeneralId: null,
                        direccionLineaId: null,
                        coordinacionId: null,
                      }))
                    }
                    placeholder="Seleccione la dependencia"
                    searchPlaceholder="Buscar dependencia…"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="pue-general">Dirección general / Oficina</Label>
                    <Combobox
                      id="pue-general"
                      options={aOpciones(generales.items)}
                      value={datos.direccionGeneralId ? String(datos.direccionGeneralId) : ""}
                      onChange={(v) =>
                        setDatos((d) => ({
                          ...d,
                          direccionGeneralId: num(v),
                          direccionLineaId: null,
                          coordinacionId: null,
                        }))
                      }
                      placeholder={datos.dependenciaId ? (generales.cargando ? "Cargando…" : "Opcional") : "Elija primero la dependencia"}
                      searchPlaceholder="Buscar…"
                      disabled={!datos.dependenciaId || generales.cargando}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="pue-linea">Dirección de línea</Label>
                    <Combobox
                      id="pue-linea"
                      options={aOpciones(lineas.items)}
                      value={datos.direccionLineaId ? String(datos.direccionLineaId) : ""}
                      onChange={(v) =>
                        setDatos((d) => ({ ...d, direccionLineaId: num(v), coordinacionId: null }))
                      }
                      placeholder={datos.direccionGeneralId ? (lineas.cargando ? "Cargando…" : "Opcional") : "Elija primero la dirección general"}
                      searchPlaceholder="Buscar…"
                      disabled={!datos.direccionGeneralId || lineas.cargando}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <Label htmlFor="pue-coordinacion">Coordinación</Label>
                    <Combobox
                      id="pue-coordinacion"
                      options={aOpciones(coordinaciones.items)}
                      value={datos.coordinacionId ? String(datos.coordinacionId) : ""}
                      onChange={(v) => setDatos((d) => ({ ...d, coordinacionId: num(v) }))}
                      placeholder={datos.direccionLineaId ? (coordinaciones.cargando ? "Cargando…" : "Opcional") : "Elija primero la dirección de línea"}
                      searchPlaceholder="Buscar…"
                      disabled={!datos.direccionLineaId || coordinaciones.cargando}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users className="size-4.5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">Convocatoria</h3>
                  <p className="text-xs text-muted-foreground">
                    Defina cuántos puestos se ofrecen y si el cargo queda disponible en el período.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-[14rem_1fr] sm:items-start">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pue-plazas">Plazas (puestos disponibles) *</Label>
                  <Input id="pue-plazas" type="number" min={1} max={999} value={datos.plazas} onChange={(e) => setDatos((d) => ({ ...d, plazas: Number(e.target.value) || 1 }))} />
                  <p className="text-xs text-muted-foreground">
                    Cantidad de personas a contratar para este cargo en la convocatoria.
                  </p>
                </div>
                <label className="flex min-h-11 items-center gap-2 rounded-md border border-border/70 bg-background px-3 text-sm sm:mt-6">
                  <Checkbox checked={datos.activo} onCheckedChange={(v) => setDatos((d) => ({ ...d, activo: v === true }))} />
                  Cargo activo en la convocatoria
                </label>
              </div>
            </section>

            {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button>
          <Button type="button" onClick={guardar} disabled={pendiente || !cat}>{pendiente ? "Guardando…" : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const REQUISITO_VACIO: DatosRequisito = {
  categoria: "DESEABLE", campo: "", operador: "TIENE", valor: "", descripcion: "", justificacion: "", orden: 0, activo: true,
};

const ORDEN_CATEGORIAS: CategoriaRequisito[] = ["DESEABLE", "INFORMATIVO", "LEGAL", "INSTITUCIONAL"];
const DETALLE_CATEGORIA: Record<
  CategoriaRequisito,
  { descripcion: string; bloquea: boolean; icono: LucideIcon }
> = {
  DESEABLE: {
    descripcion: "Suma méritos al postulante; no impide avanzar.",
    bloquea: false,
    icono: Sparkles,
  },
  INFORMATIVO: {
    descripcion: "Es un dato de referencia; no bloquea.",
    bloquea: false,
    icono: Info,
  },
  LEGAL: {
    descripcion: "Lo exige la ley; si no se cumple, puede bloquear.",
    bloquea: true,
    icono: Scale,
  },
  INSTITUCIONAL: {
    descripcion: "Lo exige la institución; si no se cumple, puede bloquear.",
    bloquea: true,
    icono: Landmark,
  },
};

const OPERADORES_CON_VALOR = new Set(["MAYOR_IGUAL", "MENOR_IGUAL", "IGUAL", "CONTIENE"]);

const ICONO_POR_GRUPO: Record<string, LucideIcon> = {
  "Formación académica": GraduationCap,
  "Experiencia laboral": Briefcase,
  "Currículum": FileText,
  "Disponibilidad": CalendarClock,
  "Idiomas y certificaciones": Languages,
  "Datos personales": UserRound,
};

const GRUPOS_CAMPO_REQUISITO = Array.from(
  new Set(CAMPOS_REQUISITO.map((c) => c.grupo)),
).map((grupo) => ({
  grupo,
  icono: ICONO_POR_GRUPO[grupo] ?? FileText,
  campos: CAMPOS_REQUISITO.filter((c) => c.grupo === grupo),
}));

export function FormularioRequisito({
  puestoId, requisito, onCerrar, onGuardado,
}: {
  puestoId: string; requisito: Requisito | null; onCerrar: () => void; onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosRequisito>(() => requisito ? {
    categoria: requisito.categoria, campo: requisito.campo, operador: requisito.operador, valor: requisito.valor,
    descripcion: requisito.descripcion, justificacion: requisito.justificacion, orden: requisito.orden, activo: requisito.activo,
  } : REQUISITO_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const [grupoActivo, setGrupoActivo] = useState<string>(() => {
    const inicial = CAMPOS_REQUISITO.find((c) => c.valor === (requisito?.campo ?? ""));
    if (inicial) return inicial.grupo;
    return requisito?.campo ? "personalizado" : "";
  });
  const exigeJustificacion = datos.categoria === "LEGAL" || datos.categoria === "INSTITUCIONAL";
  const campoSeleccionado = CAMPOS_REQUISITO.find((c) => c.valor === datos.campo);
  const campoPersonalizado = datos.campo !== "" && !campoSeleccionado;
  const camposDelGrupo = grupoActivo === "personalizado"
    ? []
    : GRUPOS_CAMPO_REQUISITO.find((g) => g.grupo === grupoActivo)?.campos ?? [];

  function elegirGrupo(grupo: string) {
    setGrupoActivo(grupo);
    if (grupo === "personalizado") return;
    const actual = CAMPOS_REQUISITO.find((c) => c.valor === datos.campo);
    if (!actual || actual.grupo !== grupo) setDatos((d) => ({ ...d, campo: "" }));
  }

  function guardar(agregarOtro = false) {
    setError(null);
    if (!datos.campo) return setError("Seleccione el dato que desea evaluar.");
    if (!datos.descripcion.trim()) return setError("Indique la descripción del requisito.");
    if (exigeJustificacion && !datos.justificacion.trim()) {
      return setError("La justificación es obligatoria para requisitos legales o institucionales.");
    }
    if (OPERADORES_CON_VALOR.has(datos.operador) && !datos.valor.trim()) {
      return setError("Indique el valor esperado para la comparación seleccionada.");
    }
    const limpio: DatosRequisito = {
      ...datos,
      valor: datos.valor.trim(),
      descripcion: datos.descripcion.trim(),
      justificacion: datos.justificacion.trim(),
    };
    iniciar(async () => {
      const r = requisito
        ? await editarRequisitoAction(requisito.id, limpio)
        : await crearRequisitoAction(puestoId, limpio);
      if (!r.ok) return setError(r.error);
      onGuardado();
      if (agregarOtro) {
        setDatos(REQUISITO_VACIO);
        setGrupoActivo("");
        setError(null);
        toast.success("Requisito agregado. Puede agregar otro.");
        return;
      }
      toast.success(requisito ? "Requisito actualizado." : "Requisito agregado.");
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{requisito ? "Editar requisito" : "Agregar requisito"}</DialogTitle>
          <DialogDescription>
            Defina qué se exige al postulante. El tipo determina si el requisito puede bloquear la
            postulación; los requisitos legales e institucionales requieren justificación.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ListChecks className="size-4.5" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-semibold">Tipo de requisito</h3>
                <p className="text-xs text-muted-foreground">
                  Elija si es un mérito, una referencia o una condición obligatoria.
                </p>
              </div>
            </div>
            <div
              role="radiogroup"
              aria-label="Tipo de requisito"
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              {ORDEN_CATEGORIAS.map((c) => {
                const detalle = DETALLE_CATEGORIA[c];
                const Icono = detalle.icono;
                const seleccionada = datos.categoria === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={seleccionada}
                    onClick={() => setDatos((d) => ({ ...d, categoria: c }))}
                    className={`flex w-full flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-all ${
                      seleccionada
                        ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                        : "border-border/70 bg-background hover:border-primary/40 hover:bg-muted/30"
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <Icono className="size-4 text-primary" aria-hidden />
                        {CATEGORIA_REQUISITO[c].texto}
                      </span>
                      {seleccionada ? (
                        <CheckCircle2 className="size-4 text-primary" aria-hidden />
                      ) : null}
                    </span>
                    <span className="text-xs text-muted-foreground">{detalle.descripcion}</span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {detalle.bloquea ? "Puede bloquear la postulación" : "No bloquea la postulación"}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="size-4.5" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-semibold">Dato a evaluar</h3>
                <p className="text-xs text-muted-foreground">
                  Seleccione el dato del expediente y cómo se comparará con el valor esperado.
                  Cada requisito evalúa un solo dato: para exigir varios, agregue un requisito por cada uno.
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-4">
              <div className="flex flex-col gap-2">
                <div>
                  <Label>Grupo de datos *</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Elija primero el grupo al que pertenece el dato que desea evaluar.
                  </p>
                </div>
                <div role="radiogroup" aria-label="Grupo de datos" className="grid gap-2 sm:grid-cols-3">
                  {GRUPOS_CAMPO_REQUISITO.map(({ grupo, icono: Icono }) => {
                    const activo = grupoActivo === grupo;
                    return (
                      <button
                        key={grupo}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        onClick={() => elegirGrupo(grupo)}
                        className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-all ${
                          activo
                            ? "border-primary bg-primary/5 text-foreground shadow-sm ring-1 ring-primary/20"
                            : "border-border/70 bg-background text-muted-foreground hover:border-primary/40 hover:bg-muted/30 hover:text-foreground"
                        }`}
                      >
                        <Icono className={`size-4 shrink-0 ${activo ? "text-primary" : "text-muted-foreground"}`} aria-hidden />
                        <span className="min-w-0 flex-1">{grupo}</span>
                        {activo ? <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden /> : null}
                      </button>
                    );
                  })}
                  {campoPersonalizado ? (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={grupoActivo === "personalizado"}
                      onClick={() => elegirGrupo("personalizado")}
                      className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-all ${
                        grupoActivo === "personalizado"
                          ? "border-primary bg-primary/5 text-foreground shadow-sm ring-1 ring-primary/20"
                          : "border-border/70 bg-background text-muted-foreground hover:border-primary/40 hover:bg-muted/30 hover:text-foreground"
                      }`}
                    >
                      <Info className={`size-4 shrink-0 ${grupoActivo === "personalizado" ? "text-primary" : "text-muted-foreground"}`} aria-hidden />
                      <span className="min-w-0 flex-1">Personalizado</span>
                      {grupoActivo === "personalizado" ? <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden /> : null}
                    </button>
                  ) : null}
                </div>
              </div>

              {grupoActivo === "" ? (
                <p className="rounded-md border border-dashed border-border/70 bg-background p-3 text-xs text-muted-foreground">
                  Seleccione arriba el grupo de datos para ver los campos disponibles.
                </p>
              ) : grupoActivo === "personalizado" ? (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <p className="text-sm font-medium">Campo personalizado (actual)</p>
                  <p className="text-xs text-muted-foreground">
                    Este requisito usa un campo no catalogado. Se conservará si guarda sin elegir otro.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Label>Campo a validar *</Label>
                  <div role="radiogroup" aria-label="Campo a validar" className="grid gap-2 sm:grid-cols-2">
                    {camposDelGrupo.map((c) => {
                      const seleccionado = datos.campo === c.valor;
                      return (
                        <button
                          key={c.valor}
                          type="button"
                          role="radio"
                          aria-checked={seleccionado}
                          onClick={() => setDatos((d) => ({ ...d, campo: c.valor }))}
                          className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-all ${
                            seleccionado
                              ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                              : "border-border/70 bg-background hover:border-primary/40 hover:bg-muted/30"
                          }`}
                        >
                          <span className="flex w-full items-center justify-between gap-2">
                            <span className="text-sm font-medium">{c.etiqueta}</span>
                            {seleccionado ? <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden /> : null}
                          </span>
                          <span className="text-xs text-muted-foreground">Ej. {c.ejemplo}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {campoSeleccionado?.ayuda ?? "Seleccione el dato que se evaluará."}
                  </p>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Comparación *</Label>
                  <Select value={datos.operador} onValueChange={(v) => setDatos((d) => ({ ...d, operador: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {OPERADORES.map(([valor, texto]) => (
                        <SelectItem key={valor} value={valor}>{texto}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Cómo se compara el dato del postulante con el valor esperado.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="req-valor">Valor esperado</Label>
                  <Input
                    id="req-valor"
                    value={datos.valor}
                    maxLength={200}
                    placeholder={campoSeleccionado?.ejemplo ? `Ej. ${campoSeleccionado.ejemplo}` : "Valor de referencia"}
                    onChange={(e) => setDatos((d) => ({ ...d, valor: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Déjelo vacío si solo desea exigir que el dato exista.
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="req-desc">Descripción *</Label>
                <Textarea
                  id="req-desc"
                  value={datos.descripcion}
                  maxLength={300}
                  className="min-h-20"
                  placeholder="Ej. Título universitario en telecomunicaciones"
                  onChange={(e) => setDatos((d) => ({ ...d, descripcion: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">
                  Explique el requisito en palabras claras para el postulante y Captación.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheck className="size-4.5" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-semibold">Justificación y vigencia</h3>
                <p className="text-xs text-muted-foreground">
                  Indique por qué se solicita y si debe evaluarse en la convocatoria.
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="req-just">Justificación {exigeJustificacion ? "*" : "(opcional)"}</Label>
                <Textarea
                  id="req-just"
                  value={datos.justificacion}
                  maxLength={1000}
                  className={`min-h-24 ${exigeJustificacion ? "border-warning/50" : ""}`}
                  placeholder={exigeJustificacion ? "Explique la norma o decisión institucional que lo respalda" : "Opcional"}
                  onChange={(e) => setDatos((d) => ({ ...d, justificacion: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">
                  {exigeJustificacion
                    ? "Obligatoria: el requisito es legal o institucional y puede bloquear la postulación."
                    : "Opcional para requisitos deseables o informativos."}
                </p>
              </div>
              <label className="flex min-h-11 items-center gap-2 rounded-md border border-border/70 bg-background px-3 text-sm">
                <Checkbox
                  checked={datos.activo}
                  onCheckedChange={(v) => setDatos((d) => ({ ...d, activo: v === true }))}
                />
                Requisito activo
              </label>
            </div>
          </section>

          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button>
          {!requisito ? (
            <Button type="button" variant="outline" onClick={() => guardar(true)} disabled={pendiente}>
              Guardar y agregar otro
            </Button>
          ) : null}
          <Button type="button" onClick={() => guardar()} disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const DOCUMENTO_VACIO: DatosDocumento = {
  tipo: "", nombre: "", puestoId: null, obligatorio: false, etapa: "POSTULACION", formatos: "PDF", tamanoMax: 0, activo: true,
  requiereJuridica: false,
};

function FormularioDocumento({
  periodoId, documento, puestos, onCerrar, onGuardado,
}: {
  periodoId: string; documento: DocumentoRequerido | null; puestos: Puesto[]; onCerrar: () => void; onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosDocumento>(() => documento ? {
    tipo: documento.tipo, nombre: documento.nombre, puestoId: documento.puestoId, obligatorio: documento.obligatorio,
    etapa: documento.etapa, formatos: documento.formatos, tamanoMax: documento.tamanoMax, activo: documento.activo,
    requiereJuridica: documento.requiereJuridica,
  } : DOCUMENTO_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    setError(null);
    iniciar(async () => {
      const r = documento
        ? await editarDocumentoAction(documento.id, datos)
        : await crearDocumentoAction(periodoId, datos);
      if (!r.ok) return setError(r.error);
      toast.success(documento ? "Documento actualizado." : "Documento agregado.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{documento ? "Editar documento" : "Agregar documento requerido"}</DialogTitle>
          <DialogDescription>Indique en qué etapa se pide y si es obligatorio.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="doc-tipo">Tipo *</Label>
              <Input id="doc-tipo" value={datos.tipo} maxLength={60} onChange={(e) => setDatos((d) => ({ ...d, tipo: e.target.value }))} placeholder="CV, título, constancia…" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="doc-nombre">Nombre *</Label>
              <Input id="doc-nombre" value={datos.nombre} maxLength={160} onChange={(e) => setDatos((d) => ({ ...d, nombre: e.target.value }))} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Etapa *</Label>
              <Select value={datos.etapa} onValueChange={(v) => setDatos((d) => ({ ...d, etapa: v as EtapaDocumento }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ETAPA_DOCUMENTO) as EtapaDocumento[]).map((e) => <SelectItem key={e} value={e}>{ETAPA_DOCUMENTO[e]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Cargo (opcional)</Label>
              <Select value={datos.puestoId ?? "todos"} onValueChange={(v) => setDatos((d) => ({ ...d, puestoId: v === "todos" ? null : v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todo el período</SelectItem>
                  {puestos.map((p) => <SelectItem key={p.id} value={p.id}>{p.titulo}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="doc-formatos">Formatos</Label>
              <Input id="doc-formatos" value={datos.formatos} maxLength={120} onChange={(e) => setDatos((d) => ({ ...d, formatos: e.target.value }))} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="doc-tamano">Tamaño máximo (bytes)</Label>
              <Input id="doc-tamano" type="number" min={0} value={datos.tamanoMax} onChange={(e) => setDatos((d) => ({ ...d, tamanoMax: Number(e.target.value) || 0 }))} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={datos.obligatorio} onCheckedChange={(v) => setDatos((d) => ({ ...d, obligatorio: v === true }))} />
            Documento obligatorio
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={datos.requiereJuridica} onCheckedChange={(v) => setDatos((d) => ({ ...d, requiereJuridica: v === true }))} />
            Exigencia legal: una excepción sobre este documento requiere aprobación jurídica
          </label>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoCopiar({ periodo, onCerrar, onCopiado }: { periodo: DetallePeriodo; onCerrar: () => void; onCopiado: () => void }) {
  const [nombre, setNombre] = useState(`Copia de ${periodo.nombre}`);
  const [apertura, setApertura] = useState("");
  const [cierre, setCierre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  function copiar() {
    iniciar(async () => {
      const r = await copiarPeriodoAction(periodo.id, { nombre, fechaApertura: apertura, fechaCierre: cierre });
      if (!r.ok) return setError(r.error);
      toast.success("Período copiado.");
      onCopiado();
      onCerrar();
    });
  }
  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Copiar período</DialogTitle><DialogDescription>Se copian cargos, requisitos y documentos en un nuevo borrador.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-col gap-1.5"><Label htmlFor="cop2-nombre">Nombre</Label><Input id="cop2-nombre" value={nombre} maxLength={160} onChange={(e) => setNombre(e.target.value)} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="cop2-apertura">Apertura *</Label><Input id="cop2-apertura" type="datetime-local" value={apertura} onChange={(e) => setApertura(e.target.value)} /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="cop2-cierre">Cierre *</Label><Input id="cop2-cierre" type="datetime-local" value={cierre} onChange={(e) => setCierre(e.target.value)} /></div>
          </div>
          {error ? <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{error}</p> : null}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>Cancelar</Button><Button type="button" onClick={copiar} disabled={pendiente}>{pendiente ? "Copiando…" : "Copiar"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PeriodoDetalleView({ periodoId }: { periodoId: string }) {
  const { data: session } = useSession();
  const router = useRouter();
  const gestiona = tienePermiso(session?.user?.permisos, "postulacion.gestionar_periodos");
  const [puestoForm, setPuestoForm] = useState<{ puesto: Puesto | null } | null>(null);
  const [requisitoForm, setRequisitoForm] = useState<{ puestoId: string; requisito: Requisito | null } | null>(null);
  const [documentoForm, setDocumentoForm] = useState<{ documento: DocumentoRequerido | null } | null>(null);
  const [copiar, setCopiar] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const { data, error, isLoading, mutate } = useSWR(["periodo-captacion", periodoId], async () => {
    const r = await detallePeriodoAction(periodoId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  function ejecutar(fn: () => Promise<{ ok: boolean; error?: string }>) {
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) {
        toast.error(r.error ?? "No fue posible completar la acción.");
        return;
      }
      toast.success("Listo.");
      void mutate();
    });
  }

  if (isLoading) return <div className="p-4 md:p-6"><VistaCargando mensaje="Cargando período…" /></div>;
  if (error || !data) return <div className="p-4 md:p-6"><VistaError mensaje={error instanceof Error ? error.message : "No fue posible cargar el período."} onReintentar={() => void mutate()} /></div>;

  const e = ESTADO_PERIODO[data.estado];
  const editable = gestiona && data.estado === "BORRADOR";
  const idPeriodo = data.id;

  async function exportar() {
    setExportando(true);
    const r = await exportarPeriodoAction(idPeriodo);
    setExportando(false);
    if (!r.ok) return toast.error(r.error);
    guardarXlsx(r.data.base64, r.data.nombre);
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <Link href="/captacion/periodos" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Volver a períodos
      </Link>
      <PageHeader
        titulo={data.nombre}
        descripcion={data.descripcion || "Cargos y requisitos de la convocatoria."}
        accion={<StatusBadge texto={e.texto} tono={e.tono} />}
      />
      <section className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
          <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Apertura</dt><dd className="font-medium">{fecha(data.fechaApertura)}</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Cierre</dt><dd className="font-medium">{fecha(data.fechaCierre)}</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Alternativas</dt><dd className="font-medium">{data.permiteAlternativas ? `Hasta ${data.maxAlternativas}` : "No"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">El postulante elige cargo</dt><dd className="font-medium">{data.permitePostulanteElegir ? "Sí" : "No, lo asigna Captación"}</dd></div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
          <Button type="button" variant="outline" size="sm" onClick={() => void exportar()} disabled={exportando}>
            <Download aria-hidden /> {exportando ? "Generando…" : "Exportar reporte"}
          </Button>
          {gestiona ? (
            <>
              {data.estado === "BORRADOR" ? <Button type="button" size="sm" onClick={() => ejecutar(() => abrirPeriodoAction(data.id))} disabled={pendiente}><DoorOpen aria-hidden /> Abrir período</Button> : null}
              {data.estado === "ABIERTO" ? <Button type="button" variant="outline" size="sm" onClick={() => ejecutar(() => cerrarPeriodoAction(data.id))} disabled={pendiente}><DoorClosed aria-hidden /> Cerrar período</Button> : null}
              <Button type="button" variant="ghost" size="sm" onClick={() => setCopiar(true)}><Copy aria-hidden /> Copiar</Button>
              {data.estado === "ABIERTO" ? <span className="inline-flex items-center gap-1 text-xs text-success"><Check className="size-3.5" aria-hidden /> Configuración congelada</span> : null}
            </>
          ) : null}
        </div>
      </section>

      <SeccionMetricasPeriodo periodoId={data.id} />

      <Tabs defaultValue="cargos" className="gap-4">
        <TabsList className="h-auto w-max min-w-full justify-start gap-1 rounded-xl border bg-muted/30 p-1 sm:min-w-0">
          <TabsTrigger value="cargos" className="min-h-10 rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"><Users aria-hidden /> Cargos ({data.puestosDetalle.length})</TabsTrigger>
          <TabsTrigger value="documentos" className="min-h-10 rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"><FileText aria-hidden /> Documentos ({data.documentos.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="cargos" className="flex flex-col gap-4">
          {editable ? <Button type="button" className="w-fit" onClick={() => setPuestoForm({ puesto: null })}><Plus aria-hidden /> Agregar cargo</Button> : null}
          {data.puestosDetalle.length === 0 ? <VistaVacia titulo="Sin cargos" descripcion="Agregue el primer cargo de esta convocatoria." /> : null}
          <ul className="flex flex-col gap-4">
            {data.puestosDetalle.map((p) => (
              <li key={p.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold">{p.titulo}</h3>
                    <p className="text-sm text-muted-foreground">
                      {[p.codigo, `${p.plazas} plaza(s)`, p.ubicacion].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {p.cargoId === null ? <StatusBadge texto="Sin catalogar" tono="warning" /> : null}
                    {p.activo ? <StatusBadge texto="Activo" tono="success" /> : <StatusBadge texto="Inactivo" tono="neutral" />}
                    {editable ? (
                      <>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setPuestoForm({ puesto: p })}><Pencil aria-hidden /> Editar</Button>
                        <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => { if (confirm(`¿Eliminar el cargo ${p.titulo}?`)) void ejecutar(() => eliminarPuestoAction(p.id)); }}><Trash2 aria-hidden /> Eliminar</Button>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="mt-4 border-t pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold">Requisitos</h4>
                    {editable ? <Button type="button" variant="outline" size="sm" onClick={() => setRequisitoForm({ puestoId: p.id, requisito: null })}><Plus aria-hidden /> Agregar requisito</Button> : null}
                  </div>
                  {(p.requisitosDetalle ?? []).length === 0 ? <p className="mt-2 text-sm italic text-muted-foreground">Sin requisitos.</p> : (
                    <ul className="mt-3 flex flex-col gap-2">
                      {(p.requisitosDetalle ?? []).map((r) => {
                        const cat = CATEGORIA_REQUISITO[r.categoria];
                        return (
                          <li key={r.id} className="rounded-lg bg-muted/30 p-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusBadge texto={cat.texto} tono={cat.tono} />
                                  <span className="text-sm font-medium">
                                    {etiquetaCampoRequisito(r.campo)} {textoOperadorRequisito(r.operador).toLowerCase()}
                                    {r.valor ? ` ${r.valor}` : ""}
                                  </span>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">{r.descripcion}</p>
                                {r.justificacion ? <p className="mt-1 text-xs text-muted-foreground">Justificación: {r.justificacion}</p> : null}
                              </div>
                              {editable ? (
                                <div className="flex gap-1">
                                  <Button type="button" variant="ghost" size="sm" onClick={() => setRequisitoForm({ puestoId: p.id, requisito: r })}><Pencil aria-hidden /> Editar</Button>
                                  <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => void ejecutar(() => eliminarRequisitoAction(r.id))}><Trash2 aria-hidden /> Quitar</Button>
                                </div>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="documentos" className="flex flex-col gap-4">
          {editable ? <Button type="button" className="w-fit" onClick={() => setDocumentoForm({ documento: null })}><Plus aria-hidden /> Agregar documento</Button> : null}
          {data.documentos.length === 0 ? <VistaVacia titulo="Sin documentos" descripcion="Agregue los documentos que se pedirán en este período." /> : null}
          <ul className="flex flex-col gap-3">
            {data.documentos.map((d) => (
              <li key={d.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{d.nombre}</h3>
                    <p className="text-sm text-muted-foreground">{d.tipo} · {ETAPA_DOCUMENTO[d.etapa]} · {d.obligatorio ? "Obligatorio" : "Opcional"} · {d.formatos || "Sin formato"}{d.requiereJuridica ? " · Legal" : ""}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {d.obligatorio ? <StatusBadge texto="Obligatorio" tono="warning" /> : <StatusBadge texto="Opcional" tono="neutral" />}
                    {editable ? (
                      <>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setDocumentoForm({ documento: d })}><Pencil aria-hidden /> Editar</Button>
                        <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => void ejecutar(() => eliminarDocumentoAction(d.id))}><Trash2 aria-hidden /> Eliminar</Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>

      {puestoForm ? <FormularioPuesto periodoId={data.id} puesto={puestoForm.puesto} onCerrar={() => setPuestoForm(null)} onGuardado={() => void mutate()} /> : null}
      {requisitoForm ? <FormularioRequisito puestoId={requisitoForm.puestoId} requisito={requisitoForm.requisito} onCerrar={() => setRequisitoForm(null)} onGuardado={() => void mutate()} /> : null}
      {documentoForm ? <FormularioDocumento periodoId={data.id} documento={documentoForm.documento} puestos={data.puestosDetalle} onCerrar={() => setDocumentoForm(null)} onGuardado={() => void mutate()} /> : null}
      {copiar ? <DialogoCopiar periodo={data} onCerrar={() => setCopiar(false)} onCopiado={() => { void mutate(); router.push("/captacion/periodos"); }} /> : null}
    </div>
  );
}
