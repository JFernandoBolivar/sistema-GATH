"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import useSWR from "swr";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarClock,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import PageLayout from "@/components/layout/page-layout";
import { DialogoConfirmacion } from "@/shared/ui/components/dialogo-confirmacion";
import { formatearFechaHora, oficinaDesdeNombres } from "../../domain/formato";
import { SeccionMetricasPeriodo } from "../components/seccion-metricas-periodo";
import { DialogoCopiarPeriodo } from "../components/dialogo-copiar-periodo";
import { FormularioPeriodo } from "../components/formulario-periodo";
import {
  SelectorCargoOficina,
  type EstadoCatalogosCargo,
  type ValorCargoOficina,
} from "../components/selector-cargo-oficina";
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
  type DocumentoRequerido,
  type EtapaDocumento,
  type Puesto,
  type Requisito,
} from "../../domain/periodo";
import {
  abrirPeriodoAction,
  cerrarPeriodoAction,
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

/** Entrega un XLSX recibido como base64 (las Server Actions no devuelven binarios). */
function guardarXlsx(base64: string, nombre: string): void {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FormularioPuesto({
  periodoId,
  puesto,
  onCerrar,
  onGuardado,
}: {
  periodoId: string;
  puesto: Puesto | null;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [valor, setValor] = useState<ValorCargoOficina>(() => ({
    cargoId: puesto?.cargoId ?? null,
    cargoEspecificoId: puesto?.cargoEspecificoId ?? null,
    tipoNominaId: puesto?.tipoNominaId ?? null,
    dependenciaId: puesto?.dependenciaId ?? null,
    direccionGeneralId: puesto?.direccionGeneralId ?? null,
    direccionLineaId: puesto?.direccionLineaId ?? null,
    coordinacionId: puesto?.coordinacionId ?? null,
    cargoTexto: puesto?.titulo ?? "",
    oficinaTexto: "",
    cargoNombre: puesto?.titulo,
    cargoCodigo: puesto?.codigo,
  }));
  const [plazas, setPlazas] = useState(puesto?.plazas ?? 1);
  const [activo, setActivo] = useState(puesto?.activo ?? true);
  const [estadoCat, setEstadoCat] = useState<EstadoCatalogosCargo>("cargando");
  const [error, setError] = useState<string | null>(null);
  const [intentado, setIntentado] = useState(false);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    setError(null);
    setIntentado(true);
    if (estadoCat !== "listo") {
      setError("No se han cargado los catálogos de cargos y organización. Intente nuevamente.");
      return;
    }
    if (valor.cargoId === null) return setError("Seleccione el cargo del catálogo.");
    if (valor.dependenciaId === null) return setError("Seleccione la dependencia.");
    if (!Number.isInteger(plazas) || plazas < 1 || plazas > 999) {
      return setError("Las plazas deben ser un número entero entre 1 y 999.");
    }
    const titulo = (valor.cargoNombre ?? puesto?.titulo ?? "").trim();
    if (!titulo) return setError("El cargo seleccionado no tiene un nombre válido.");
    const datos: DatosPuesto = {
      titulo,
      codigo: (valor.cargoCodigo ?? puesto?.codigo ?? "").trim(),
      plazas,
      ubicacion: puesto?.ubicacion ?? "",
      modalidad: puesto?.modalidad ?? "",
      cargoId: valor.cargoId,
      cargoEspecificoId: valor.cargoEspecificoId,
      tipoNominaId: valor.tipoNominaId,
      direccionGeneralId: valor.direccionGeneralId,
      direccionLineaId: valor.direccionLineaId,
      coordinacionId: valor.coordinacionId,
      dependenciaId: valor.dependenciaId,
      activo,
    };
    iniciar(async () => {
      const r = puesto
        ? await editarPuestoAction(puesto.id, datos)
        : await crearPuestoAction(periodoId, datos);
      if (!r.ok) return setError(r.error);
      toast.success(puesto ? "Cargo actualizado." : "Cargo agregado al período.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{puesto ? "Editar cargo" : "Agregar cargo al período"}</DialogTitle>
          <DialogDescription>
            Elija el cargo del catálogo y su ubicación organizativa. El título del puesto se toma
            del cargo seleccionado; el cargo específico y el tipo de nómina son opcionales.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {puesto && puesto.cargoId === null ? (
            <p
              role="note"
              className="rounded-md border border-warning/40 bg-warning-soft p-3 text-sm text-warning"
            >
              Este cargo se creó con texto libre. Seleccione el cargo del catálogo para guardarlo.
            </p>
          ) : null}

          <SelectorCargoOficina
            valor={valor}
            onChange={setValor}
            idPrefijo="pue"
            onEstadoCatalogos={setEstadoCat}
            conSecciones
            disabled={pendiente}
            errorCargo={
              intentado && valor.cargoId === null ? "Seleccione el cargo del catálogo." : undefined
            }
            errorOficina={
              intentado && valor.dependenciaId === null ? "Seleccione la dependencia." : undefined
            }
          />

          <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Users className="size-4" aria-hidden />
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
                <Input
                  id="pue-plazas"
                  type="number"
                  min={1}
                  max={999}
                  value={plazas}
                  onChange={(e) => setPlazas(Number(e.target.value) || 1)}
                />
                <p className="text-xs text-muted-foreground">
                  Cantidad de personas a contratar para este cargo en la convocatoria.
                </p>
              </div>
              <label className="flex min-h-11 items-center gap-2 rounded-md border border-border/70 bg-background px-3 text-sm sm:mt-6">
                <Checkbox checked={activo} onCheckedChange={(v) => setActivo(v === true)} />
                Cargo activo en la convocatoria
              </label>
            </div>
          </section>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={pendiente || estadoCat === "cargando"}>
            {pendiente ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const REQUISITO_VACIO: DatosRequisito = {
  categoria: "DESEABLE",
  campo: "",
  operador: "TIENE",
  valor: "",
  descripcion: "",
  justificacion: "",
  orden: 0,
  activo: true,
};

const ORDEN_CATEGORIAS: CategoriaRequisito[] = [
  "DESEABLE",
  "INFORMATIVO",
  "LEGAL",
  "INSTITUCIONAL",
];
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
  Currículum: FileText,
  Disponibilidad: CalendarClock,
  "Idiomas y certificaciones": Languages,
  "Datos personales": UserRound,
};

const GRUPOS_CAMPO_REQUISITO = Array.from(new Set(CAMPOS_REQUISITO.map((c) => c.grupo))).map(
  (grupo) => ({
    grupo,
    icono: ICONO_POR_GRUPO[grupo] ?? FileText,
    campos: CAMPOS_REQUISITO.filter((c) => c.grupo === grupo),
  }),
);

export function FormularioRequisito({
  puestoId,
  requisito,
  onCerrar,
  onGuardado,
}: {
  puestoId: string;
  requisito: Requisito | null;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosRequisito>(() =>
    requisito
      ? {
          categoria: requisito.categoria,
          campo: requisito.campo,
          operador: requisito.operador,
          valor: requisito.valor,
          descripcion: requisito.descripcion,
          justificacion: requisito.justificacion,
          orden: requisito.orden,
          activo: requisito.activo,
        }
      : REQUISITO_VACIO,
  );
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
  const camposDelGrupo =
    grupoActivo === "personalizado"
      ? []
      : (GRUPOS_CAMPO_REQUISITO.find((g) => g.grupo === grupoActivo)?.campos ?? []);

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
                      {detalle.bloquea
                        ? "Puede bloquear la postulación"
                        : "No bloquea la postulación"}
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
                  Seleccione el dato del expediente y cómo se comparará con el valor esperado. Cada
                  requisito evalúa un solo dato: para exigir varios, agregue un requisito por cada
                  uno.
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
                <div
                  role="radiogroup"
                  aria-label="Grupo de datos"
                  className="grid gap-2 sm:grid-cols-3"
                >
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
                        <Icono
                          className={`size-4 shrink-0 ${activo ? "text-primary" : "text-muted-foreground"}`}
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1">{grupo}</span>
                        {activo ? (
                          <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
                        ) : null}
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
                      <Info
                        className={`size-4 shrink-0 ${grupoActivo === "personalizado" ? "text-primary" : "text-muted-foreground"}`}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">Personalizado</span>
                      {grupoActivo === "personalizado" ? (
                        <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
                      ) : null}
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
                    Este requisito usa un campo no catalogado. Se conservará si guarda sin elegir
                    otro.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Label>Campo a validar *</Label>
                  <div
                    role="radiogroup"
                    aria-label="Campo a validar"
                    className="grid gap-2 sm:grid-cols-2"
                  >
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
                            {seleccionado ? (
                              <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
                            ) : null}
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
                  <Select
                    value={datos.operador}
                    onValueChange={(v) => setDatos((d) => ({ ...d, operador: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OPERADORES.map(([valor, texto]) => (
                        <SelectItem key={valor} value={valor}>
                          {texto}
                        </SelectItem>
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
                    placeholder={
                      campoSeleccionado?.ejemplo
                        ? `Ej. ${campoSeleccionado.ejemplo}`
                        : "Valor de referencia"
                    }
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
                <Label htmlFor="req-just">
                  Justificación {exigeJustificacion ? "*" : "(opcional)"}
                </Label>
                <Textarea
                  id="req-just"
                  value={datos.justificacion}
                  maxLength={1000}
                  className={`min-h-24 ${exigeJustificacion ? "border-warning/50" : ""}`}
                  placeholder={
                    exigeJustificacion
                      ? "Explique la norma o decisión institucional que lo respalda"
                      : "Opcional"
                  }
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

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          {!requisito ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => guardar(true)}
              disabled={pendiente}
            >
              Guardar y agregar otro
            </Button>
          ) : null}
          <Button type="button" onClick={() => guardar()} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const DOCUMENTO_VACIO: DatosDocumento = {
  tipo: "",
  nombre: "",
  puestoId: null,
  obligatorio: false,
  etapa: "POSTULACION",
  formatos: "PDF",
  tamanoMax: 0,
  activo: true,
  requiereJuridica: false,
};

const FORMATOS_DOCUMENTO = ["PDF", "PDF o imagen", "JPG, PNG o PDF"];

function FormularioDocumento({
  periodoId,
  documento,
  puestos,
  onCerrar,
  onGuardado,
}: {
  periodoId: string;
  documento: DocumentoRequerido | null;
  puestos: Puesto[];
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [datos, setDatos] = useState<DatosDocumento>(() =>
    documento
      ? {
          tipo: documento.tipo,
          nombre: documento.nombre,
          puestoId: documento.puestoId,
          obligatorio: documento.obligatorio,
          etapa: documento.etapa,
          formatos: documento.formatos,
          tamanoMax: documento.tamanoMax,
          activo: documento.activo,
          requiereJuridica: documento.requiereJuridica,
        }
      : DOCUMENTO_VACIO,
  );
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const formatos =
    FORMATOS_DOCUMENTO.includes(datos.formatos) || !datos.formatos
      ? FORMATOS_DOCUMENTO
      : [datos.formatos, ...FORMATOS_DOCUMENTO];
  const tamanoMb = datos.tamanoMax > 0 ? Number((datos.tamanoMax / (1024 * 1024)).toFixed(2)) : 0;

  function guardar() {
    setError(null);
    if (!datos.tipo.trim()) return setError("Indique el tipo de documento.");
    if (!datos.nombre.trim()) return setError("Indique el nombre del documento.");
    iniciar(async () => {
      const r = documento
        ? await editarDocumentoAction(documento.id, datos)
        : await crearDocumentoAction(periodoId, datos);
      if (!r.ok) return setError(r.error);
      toast.success(documento ? "Documento actualizado." : "Documento agregado al período.");
      onGuardado();
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(v) => (!v && !pendiente ? onCerrar() : undefined)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {documento ? "Editar documento" : "Agregar documento requerido"}
          </DialogTitle>
          <DialogDescription>
            Indique en qué etapa se pide, a quién aplica y si es obligatorio. Puede asociarlo a todo
            el período o a un cargo.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-4">
            <h3 className="text-sm font-semibold">Documento</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-tipo">Tipo *</Label>
                <Input
                  id="doc-tipo"
                  value={datos.tipo}
                  maxLength={60}
                  onChange={(e) => setDatos((d) => ({ ...d, tipo: e.target.value }))}
                  placeholder="CV, título, constancia…"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-nombre">Nombre *</Label>
                <Input
                  id="doc-nombre"
                  value={datos.nombre}
                  maxLength={160}
                  onChange={(e) => setDatos((d) => ({ ...d, nombre: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-etapa">Etapa *</Label>
                <Select
                  value={datos.etapa}
                  onValueChange={(v) => setDatos((d) => ({ ...d, etapa: v as EtapaDocumento }))}
                >
                  <SelectTrigger id="doc-etapa">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ETAPA_DOCUMENTO) as EtapaDocumento[]).map((e) => (
                      <SelectItem key={e} value={e}>
                        {ETAPA_DOCUMENTO[e]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-puesto">Alcance (opcional)</Label>
                <Select
                  value={datos.puestoId ?? "todos"}
                  onValueChange={(v) =>
                    setDatos((d) => ({ ...d, puestoId: v === "todos" ? null : v }))
                  }
                >
                  <SelectTrigger id="doc-puesto">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todo el período</SelectItem>
                    {puestos.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.titulo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-border/70 bg-muted/15 p-4">
            <h3 className="text-sm font-semibold">Archivo y exigencia</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-formatos">Formatos permitidos</Label>
                <Select
                  value={datos.formatos || "PDF"}
                  onValueChange={(v) => setDatos((d) => ({ ...d, formatos: v }))}
                >
                  <SelectTrigger id="doc-formatos">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formatos.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-tamano">Tamaño máximo (MB)</Label>
                <Input
                  id="doc-tamano"
                  type="number"
                  min={0}
                  step={0.5}
                  value={tamanoMb}
                  onChange={(e) =>
                    setDatos((d) => ({
                      ...d,
                      tamanoMax: Math.max(
                        0,
                        Math.round((Number(e.target.value) || 0) * 1024 * 1024),
                      ),
                    }))
                  }
                />
                <p className="text-xs text-muted-foreground">0 significa sin límite de tamaño.</p>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <label className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={datos.obligatorio}
                  onCheckedChange={(v) => setDatos((d) => ({ ...d, obligatorio: v === true }))}
                />
                <span>
                  <span className="font-medium">Documento obligatorio</span>
                  <span className="block text-xs text-muted-foreground">
                    Si falta, el expediente no puede completar la etapa.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={datos.requiereJuridica}
                  onCheckedChange={(v) => setDatos((d) => ({ ...d, requiereJuridica: v === true }))}
                />
                <span>
                  <span className="font-medium">Exigencia legal</span>
                  <span className="block text-xs text-muted-foreground">
                    Una excepción sobre este documento requiere aprobación jurídica.
                  </span>
                </span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={datos.activo}
                  onCheckedChange={(v) => setDatos((d) => ({ ...d, activo: v === true }))}
                />
                Documento activo en el período
              </label>
            </div>
          </section>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="button" onClick={guardar} disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PeriodoDetalleView({ periodoId }: { periodoId: string }) {
  const { data: session } = useSession();
  const router = useRouter();
  const gestiona = tienePermiso(session?.user?.permisos, "postulacion.gestionar_periodos");
  const [puestoForm, setPuestoForm] = useState<{ puesto: Puesto | null } | null>(null);
  const [requisitoForm, setRequisitoForm] = useState<{
    puestoId: string;
    requisito: Requisito | null;
  } | null>(null);
  const [documentoForm, setDocumentoForm] = useState<{
    documento: DocumentoRequerido | null;
  } | null>(null);
  const [editarPeriodo, setEditarPeriodo] = useState(false);
  const [copiar, setCopiar] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<{
    titulo: string;
    descripcion: string;
    etiqueta: string;
    peligro?: boolean;
    exito: string;
    accion: () => Promise<{ ok: boolean; error?: string }>;
  } | null>(null);
  const { data, error, isLoading, mutate } = useSWR(["periodo-captacion", periodoId], async () => {
    const r = await detallePeriodoAction(periodoId);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  });

  function ejecutar(fn: () => Promise<{ ok: boolean; error?: string }>, exito: string) {
    setErrorConfirmacion(null);
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) {
        setErrorConfirmacion(r.error ?? "No fue posible completar la acción.");
        return;
      }
      toast.success(exito);
      setConfirmacion(null);
      void mutate();
    });
  }

  function pedirConfirmacion(c: NonNullable<typeof confirmacion>) {
    setErrorConfirmacion(null);
    setConfirmacion(c);
  }

  if (isLoading) {
    return (
      <PageLayout title="Período de captación">
        <VistaCargando mensaje="Cargando período…" />
      </PageLayout>
    );
  }
  if (error || !data) {
    return (
      <PageLayout title="Período de captación">
        <VistaError
          mensaje={error instanceof Error ? error.message : "No fue posible cargar el período."}
          onReintentar={() => void mutate()}
        />
      </PageLayout>
    );
  }

  const e = ESTADO_PERIODO[data.estado];
  const editable = gestiona && data.estado === "BORRADOR";
  const idPeriodo = data.id;
  const nombrePuesto = (id: string | null) =>
    id
      ? (data.puestosDetalle.find((p) => p.id === id)?.titulo ?? "Cargo del período")
      : "Todo el período";

  async function exportar() {
    setExportando(true);
    const r = await exportarPeriodoAction(idPeriodo);
    setExportando(false);
    if (!r.ok) return toast.error(r.error);
    guardarXlsx(r.data.base64, r.data.nombre);
    toast.success("Reporte del período generado.");
  }

  return (
    <PageLayout
      title={data.nombre}
      description={
        data.descripcion || "Cargos convocados, requisitos y documentos de la convocatoria."
      }
      migas={
        <Link
          href="/captacion/periodos"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> Volver a Períodos de captación
        </Link>
      }
      accion={
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <StatusBadge texto={e.texto} tono={e.tono} />
          {editable ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditarPeriodo(true)}
            >
              <Pencil aria-hidden /> Editar período
            </Button>
          ) : null}
        </div>
      }
    >
      <section
        className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
        aria-label="Resumen del período"
      >
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Apertura</dt>
            <dd className="font-medium">{formatearFechaHora(data.fechaApertura)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Cierre</dt>
            <dd className="font-medium">{formatearFechaHora(data.fechaCierre)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Alternativas</dt>
            <dd className="font-medium">
              {data.permiteAlternativas ? `Hasta ${data.maxAlternativas}` : "No"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              El postulante elige cargo
            </dt>
            <dd className="font-medium">
              {data.permitePostulanteElegir ? "Sí" : "No, lo asigna Captación"}
            </dd>
          </div>
        </dl>
        {data.estado === "BORRADOR" ? (
          <p className="mt-4 flex items-start gap-2 border-t pt-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            Este período está en borrador: puede ajustar fechas, cargos, requisitos y documentos. Al
            abrirlo, la configuración quedará congelada.
          </p>
        ) : (
          <p className="mt-4 flex items-start gap-2 border-t pt-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            {data.estado === "ABIERTO"
              ? "El período está abierto y su configuración está congelada. Para cambiar cargos o documentos, copie el período a un nuevo borrador."
              : "El período está cerrado: no recibe nuevas postulaciones. Puede copiarlo a un nuevo borrador."}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
          {gestiona && data.estado === "BORRADOR" ? (
            <Button
              type="button"
              size="sm"
              disabled={pendiente}
              onClick={() =>
                pedirConfirmacion({
                  titulo: "Abrir el período de captación",
                  descripcion: `Al abrir «${data.nombre}», la configuración de cargos, requisitos y documentos quedará congelada y los postulantes podrán postularse.`,
                  etiqueta: "Abrir período",
                  exito: "Período abierto. La configuración quedó congelada.",
                  accion: () => abrirPeriodoAction(data.id),
                })
              }
            >
              <DoorOpen aria-hidden /> Abrir período
            </Button>
          ) : null}
          {gestiona && data.estado === "ABIERTO" ? (
            <Button
              type="button"
              size="sm"
              disabled={pendiente}
              onClick={() =>
                pedirConfirmacion({
                  titulo: "Cerrar el período de captación",
                  descripcion: `Al cerrar «${data.nombre}», el período dejará de recibir postulaciones. Podrá copiarlo a un nuevo borrador cuando lo necesite.`,
                  etiqueta: "Cerrar período",
                  exito: "Período cerrado. Ya no recibe postulaciones.",
                  accion: () => cerrarPeriodoAction(data.id),
                })
              }
            >
              <DoorClosed aria-hidden /> Cerrar período
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void exportar()}
            disabled={exportando}
          >
            <Download aria-hidden /> {exportando ? "Generando…" : "Exportar reporte"}
          </Button>
          {gestiona ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setCopiar(true)}>
              <Copy aria-hidden /> Copiar período
            </Button>
          ) : null}
        </div>
      </section>

      <SeccionMetricasPeriodo periodoId={data.id} />

      <Tabs defaultValue="cargos" className="gap-4">
        <TabsList className="h-auto w-max min-w-full justify-start gap-1 rounded-xl border bg-muted/30 p-1 sm:min-w-0">
          <TabsTrigger
            value="cargos"
            className="min-h-10 rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            <Users aria-hidden /> Cargos ({data.puestosDetalle.length})
          </TabsTrigger>
          <TabsTrigger
            value="documentos"
            className="min-h-10 rounded-lg px-3 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            <FileText aria-hidden /> Documentos ({data.documentos.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cargos" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Cargos convocados</h2>
              <p className="text-sm text-muted-foreground">
                Cada cargo convocado define el cargo, la oficina, las plazas y los requisitos que se
                evaluarán.
              </p>
            </div>
            {editable ? (
              <Button type="button" onClick={() => setPuestoForm({ puesto: null })}>
                <Plus aria-hidden /> Agregar cargo
              </Button>
            ) : null}
          </div>
          {data.puestosDetalle.length === 0 ? (
            <VistaVacia
              titulo="Aún no hay cargos convocados"
              descripcion={
                editable
                  ? "Agregue el primer cargo de esta convocatoria para empezar."
                  : "Este período no tiene cargos convocados."
              }
              accion={
                editable ? (
                  <Button type="button" onClick={() => setPuestoForm({ puesto: null })}>
                    <Plus aria-hidden /> Agregar cargo
                  </Button>
                ) : undefined
              }
            />
          ) : null}
          <ul className="flex flex-col gap-4">
            {data.puestosDetalle.map((p) => {
              const nombres = p.nombres ?? {};
              const oficina = oficinaDesdeNombres(nombres, p.ubicacion || "");
              const clasificacion = [nombres.cargo_especifico, nombres.tipo_nomina]
                .filter(Boolean)
                .join(" · ");
              return (
                <li
                  key={p.id}
                  className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold">{p.titulo}</h3>
                        {p.cargoId === null ? (
                          <StatusBadge texto="Sin catalogar" tono="warning" />
                        ) : null}
                        {!p.activo ? <StatusBadge texto="Inactivo" tono="neutral" /> : null}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {[p.codigo || "", `${p.plazas} ${p.plazas === 1 ? "plaza" : "plazas"}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {oficina ? (
                        <p className="mt-1 flex items-start gap-1.5 text-sm">
                          <Building2
                            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                            aria-hidden
                          />
                          <span className="break-words">{oficina}</span>
                        </p>
                      ) : null}
                      {clasificacion ? (
                        <p className="mt-1 text-sm text-muted-foreground">{clasificacion}</p>
                      ) : null}
                    </div>
                    {editable ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPuestoForm({ puesto: p })}
                        >
                          <Pencil aria-hidden /> Editar cargo
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() =>
                            pedirConfirmacion({
                              titulo: "Eliminar el cargo del período",
                              descripcion: `Se eliminará el cargo «${p.titulo}» con sus requisitos. Esta acción no se puede deshacer.`,
                              etiqueta: "Eliminar cargo",
                              peligro: true,
                              exito: "Cargo eliminado del período.",
                              accion: () => eliminarPuestoAction(p.id),
                            })
                          }
                        >
                          <Trash2 aria-hidden /> Eliminar
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <div className="mt-4 border-t pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold">
                        Requisitos ({(p.requisitosDetalle ?? []).length})
                      </h4>
                      {editable ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setRequisitoForm({ puestoId: p.id, requisito: null })}
                        >
                          <Plus aria-hidden /> Agregar requisito
                        </Button>
                      ) : null}
                    </div>
                    {(p.requisitosDetalle ?? []).length === 0 ? (
                      <p className="mt-2 text-sm italic text-muted-foreground">
                        Sin requisitos configurados: todas las postulaciones quedarán como «No
                        evaluable».
                      </p>
                    ) : (
                      <ul className="mt-3 flex flex-col divide-y rounded-lg border border-border/60">
                        {(p.requisitosDetalle ?? []).map((r) => {
                          const cat = CATEGORIA_REQUISITO[r.categoria];
                          return (
                            <li
                              key={r.id}
                              className="flex flex-wrap items-start justify-between gap-3 p-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusBadge texto={cat.texto} tono={cat.tono} />
                                  <span className="text-sm font-medium">
                                    {etiquetaCampoRequisito(r.campo)}{" "}
                                    {textoOperadorRequisito(r.operador).toLowerCase()}
                                    {r.valor ? ` ${r.valor}` : ""}
                                  </span>
                                </div>
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {r.descripcion}
                                </p>
                                {r.justificacion ? (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    Justificación: {r.justificacion}
                                  </p>
                                ) : null}
                              </div>
                              {editable ? (
                                <div className="flex shrink-0 gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      setRequisitoForm({ puestoId: p.id, requisito: r })
                                    }
                                  >
                                    <Pencil aria-hidden /> Editar
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive"
                                    onClick={() =>
                                      pedirConfirmacion({
                                        titulo: "Quitar el requisito",
                                        descripcion: `Se quitará el requisito «${r.descripcion}» del cargo «${p.titulo}».`,
                                        etiqueta: "Quitar requisito",
                                        peligro: true,
                                        exito: "Requisito eliminado.",
                                        accion: () => eliminarRequisitoAction(r.id),
                                      })
                                    }
                                  >
                                    <Trash2 aria-hidden /> Quitar
                                  </Button>
                                </div>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </TabsContent>

        <TabsContent value="documentos" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Documentos requeridos</h2>
              <p className="text-sm text-muted-foreground">
                Indique qué documentos se solicitarán, en qué etapa y si aplican a todo el período o
                a un cargo.
              </p>
            </div>
            {editable ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDocumentoForm({ documento: null })}
              >
                <Plus aria-hidden /> Agregar documento
              </Button>
            ) : null}
          </div>
          {data.documentos.length === 0 ? (
            <VistaVacia
              titulo="Sin documentos requeridos"
              descripcion={
                editable
                  ? "Agregue los documentos que se pedirán en esta convocatoria."
                  : "Este período no tiene documentos configurados."
              }
            />
          ) : null}
          <ul className="flex flex-col gap-3">
            {data.documentos.map((d) => (
              <li key={d.id} className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{d.nombre}</h3>
                      {d.obligatorio ? (
                        <StatusBadge texto="Obligatorio" tono="warning" />
                      ) : (
                        <StatusBadge texto="Opcional" tono="neutral" />
                      )}
                      {d.requiereJuridica ? (
                        <StatusBadge texto="Exigencia legal" tono="info" />
                      ) : null}
                      {!d.activo ? <StatusBadge texto="Inactivo" tono="neutral" /> : null}
                    </div>
                    <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <dt className="text-xs">Tipo</dt>
                        <dd className="font-medium text-foreground">{d.tipo}</dd>
                      </div>
                      <div>
                        <dt className="text-xs">Alcance</dt>
                        <dd className="font-medium text-foreground">{nombrePuesto(d.puestoId)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs">Etapa</dt>
                        <dd className="font-medium text-foreground">{ETAPA_DOCUMENTO[d.etapa]}</dd>
                      </div>
                      <div>
                        <dt className="text-xs">Formatos y tamaño</dt>
                        <dd className="font-medium text-foreground">
                          {[
                            d.formatos || "Sin formato",
                            d.tamanoMax > 0
                              ? `${(d.tamanoMax / (1024 * 1024)).toFixed(1)} MB`
                              : "sin límite",
                          ].join(" · ")}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  {editable ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDocumentoForm({ documento: d })}
                      >
                        <Pencil aria-hidden /> Editar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() =>
                          pedirConfirmacion({
                            titulo: "Eliminar el documento requerido",
                            descripcion: `Se eliminará «${d.nombre}» de los documentos del período. Esta acción no se puede deshacer.`,
                            etiqueta: "Eliminar documento",
                            peligro: true,
                            exito: "Documento eliminado del período.",
                            accion: () => eliminarDocumentoAction(d.id),
                          })
                        }
                      >
                        <Trash2 aria-hidden /> Eliminar
                      </Button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>

      {puestoForm ? (
        <FormularioPuesto
          periodoId={data.id}
          puesto={puestoForm.puesto}
          onCerrar={() => setPuestoForm(null)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {requisitoForm ? (
        <FormularioRequisito
          puestoId={requisitoForm.puestoId}
          requisito={requisitoForm.requisito}
          onCerrar={() => setRequisitoForm(null)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {documentoForm ? (
        <FormularioDocumento
          periodoId={data.id}
          documento={documentoForm.documento}
          puestos={data.puestosDetalle}
          onCerrar={() => setDocumentoForm(null)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {editarPeriodo ? (
        <FormularioPeriodo
          abierto
          periodo={data}
          onCerrar={() => setEditarPeriodo(false)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {copiar ? (
        <DialogoCopiarPeriodo
          periodo={data}
          onCerrar={() => setCopiar(false)}
          onCopiado={() => {
            void mutate();
            router.push("/captacion/periodos");
          }}
        />
      ) : null}
      <DialogoConfirmacion
        abierto={confirmacion !== null}
        titulo={confirmacion?.titulo ?? ""}
        descripcion={confirmacion?.descripcion}
        etiquetaConfirmar={confirmacion?.etiqueta}
        peligro={confirmacion?.peligro}
        pendiente={pendiente}
        error={errorConfirmacion}
        onConfirmar={() => {
          if (confirmacion) ejecutar(confirmacion.accion, confirmacion.exito);
        }}
        onCancelar={() => {
          setConfirmacion(null);
          setErrorConfirmacion(null);
        }}
      />
    </PageLayout>
  );
}
