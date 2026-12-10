"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { ArrowLeft, ArrowRight, CalendarClock, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CampoFechaHora } from "@/shared/ui/components/campo-fecha-hora";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Label } from "@/shared/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Textarea } from "@/shared/ui/components/textarea";
import type {
  AlcanceDTO,
  DatosProcesoDTO,
  ProcesoDTO,
} from "../../../application/dtos/proceso-dto";
import {
  ACCIONES_SOLICITABLES,
  CODIGOS_SECCION_ORDENADOS,
  SECCIONES_DEF,
  claveAccion,
  claveCampo,
  esEntidadDeLista,
  nombreSeccion,
} from "../../../domain/value-objects/campos-seccion";
import { listarCatalogoAlcanceAction } from "../../../infrastructure/actions/procesos-actions";
import { aInputLocal, desdeInputLocal, formatearFecha } from "./formato";
import { SelectorAlcance } from "./selector-alcance";
import { SelectorTrabajadores } from "./selector-trabajadores";
import { SelectorDiasRecordatorio } from "./selector-dias-recordatorio";

const SECCIONES_SELECCION = CODIGOS_SECCION_ORDENADOS.map((codigo) => {
  const def = SECCIONES_DEF[codigo];
  const claves = new Set<string>();
  for (const entidad of def.entidades) {
    for (const campo of entidad.campos) claves.add(claveCampo(entidad.entidad, campo.campo));
    // Las entidades de lista se habilitan por acciones (agregar, corregir, quitar).
    if (esEntidadDeLista(entidad.entidad)) {
      for (const accion of ACCIONES_SOLICITABLES) {
        claves.add(claveAccion(entidad.entidad, accion.accion));
      }
    }
  }
  return { codigo, nombre: def.nombre, resumen: def.resumen, claves: [...claves] };
});

const TOTAL_SECCIONES = SECCIONES_SELECCION.length;

function clavesDeSecciones(secciones: readonly string[]): string[] {
  const elegidas = new Set(secciones);
  return SECCIONES_SELECCION.filter((s) => elegidas.has(s.codigo)).flatMap((s) => s.claves);
}

function fechaPorDefecto(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  fecha.setMinutes(0, 0, 0);
  return aInputLocal(fecha.toISOString());
}

function alcanceInicial(proceso: ProcesoDTO | null): AlcanceDTO {
  return (
    proceso?.alcance ?? {
      todos: true,
      direcciones: [],
      dependencias: [],
      direcciones_linea: [],
      coordinaciones: [],
      cedulas: [],
      condiciones: ["ACTIVO"],
      solo_incompletos: false,
    }
  );
}

function describirCondiciones(condiciones: AlcanceDTO["condiciones"]): string {
  const activos = condiciones.includes("ACTIVO");
  const pasivos = condiciones.includes("PASIVO");
  if (activos && pasivos) return "activos y pasivos";
  if (pasivos) return "pasivos";
  if (activos) return "activos";
  return "sin condición";
}

function resumenAlcance(alcance: AlcanceDTO, cedulas: string[]): string {
  const condicion = describirCondiciones(alcance.condiciones);
  if (alcance.todos) {
    return alcance.solo_incompletos
      ? `Todos (${condicion}) con datos incompletos`
      : `Todos (${condicion})`;
  }
  const partes: string[] = [];
  if (alcance.dependencias.length) partes.push(`${alcance.dependencias.length} dependencia(s)`);
  if (alcance.direcciones.length)
    partes.push(`${alcance.direcciones.length} dirección(es) general(es)`);
  if (alcance.direcciones_linea.length)
    partes.push(`${alcance.direcciones_linea.length} dirección(es) de línea`);
  if (alcance.coordinaciones.length)
    partes.push(`${alcance.coordinaciones.length} coordinación(es)`);
  if (cedulas.length) partes.push(`${cedulas.length} cédula(s)`);
  if (alcance.solo_incompletos) partes.push("solo datos incompletos");
  return `${partes.join(" · ") || "Sin unidades"} (${condicion})`;
}

interface Props {
  proceso: ProcesoDTO | null;
  pendiente: boolean;
  erroresServidor?: Record<string, string[]>;
  onCerrar: () => void;
  onGuardar: (datos: Partial<DatosProcesoDTO>) => void;
}

/**
 * Crear o editar un proceso en dos pasos: configuración (qué, cuándo, a quién y qué datos)
 * y avisos + mensaje al trabajador. Un proceso abierto solo admite el segundo paso.
 */
export function FormularioProceso({
  proceso,
  pendiente,
  erroresServidor,
  onCerrar,
  onGuardar,
}: Props) {
  const catalogo = useSWR("procesos-catalogo-alcance", async () => {
    const res = await listarCatalogoAlcanceAction();
    if (!res.ok) throw new Error(res.mensaje);
    return res.datos;
  });
  const soloAvisos = proceso?.estado === "ABIERTO";
  const [paso, setPaso] = useState<1 | 2>(soloAvisos ? 2 : 1);
  const [nombre, setNombre] = useState(proceso?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(proceso?.descripcion ?? "");
  const [apertura, setApertura] = useState(
    aInputLocal(proceso?.fecha_apertura) || fechaPorDefecto(0),
  );
  const [cierre, setCierre] = useState(aInputLocal(proceso?.fecha_cierre) || fechaPorDefecto(15));
  const [alcance, setAlcance] = useState<AlcanceDTO>(alcanceInicial(proceso));
  const [cedulas, setCedulas] = useState<string[]>(proceso?.alcance.cedulas ?? []);
  const [secciones, setSecciones] = useState<string[]>(proceso?.secciones ?? []);
  const [obligatorio, setObligatorio] = useState(proceso?.obligatorio ?? true);
  const [dias, setDias] = useState<number[]>(proceso?.dias_recordatorio ?? [3, 1]);
  const [avisos, setAvisos] = useState({
    abrir: proceso?.notificar_al_abrir ?? false,
    recordatorios: proceso?.notificar_recordatorios ?? false,
    prorrogas: proceso?.notificar_prorrogas ?? false,
    cierre: proceso?.notificar_al_cerrar ?? false,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.getElementById("formulario-proceso")?.scrollTo({ top: 0 });
  }, [paso]);

  function alternarSeccion(codigo: string, marcada: boolean) {
    setSecciones((prev) =>
      marcada ? [...new Set([...prev, codigo])] : prev.filter((c) => c !== codigo),
    );
  }

  function cedulasIngresadas(): string[] {
    return cedulas;
  }

  function validarConfiguracion(): string | null {
    if (!nombre.trim()) return "El proceso debe tener un nombre.";
    if (!apertura || !cierre) return "Indique la fecha de apertura y la de cierre.";
    if (desdeInputLocal(cierre) <= desdeInputLocal(apertura)) {
      return "La fecha de cierre debe ser posterior a la de apertura.";
    }
    if (alcance.condiciones.length === 0) {
      return "Seleccione al menos una condición: personal activo o pasivo.";
    }
    if (secciones.length === 0) return "Seleccione al menos una sección a actualizar.";
    const sinAlcance =
      !alcance.todos &&
      alcance.direcciones.length === 0 &&
      alcance.dependencias.length === 0 &&
      alcance.direcciones_linea.length === 0 &&
      alcance.coordinaciones.length === 0 &&
      cedulasIngresadas().length === 0 &&
      !alcance.solo_incompletos;
    if (sinAlcance) return "Seleccione un alcance o marque «solo datos incompletos».";
    return null;
  }

  function continuar() {
    const problema = validarConfiguracion();
    if (problema) {
      setError(problema);
      document.getElementById("formulario-proceso")?.scrollTo({ top: 0 });
      return;
    }
    setError(null);
    setPaso(2);
  }

  function guardar() {
    if (soloAvisos) {
      setError(null);
      onGuardar({
        descripcion: descripcion.trim(),
        dias_recordatorio: dias,
        notificar_recordatorios: avisos.recordatorios,
      });
      return;
    }
    const problema = validarConfiguracion();
    if (problema) {
      setError(problema);
      setPaso(1);
      return;
    }
    setError(null);
    onGuardar({
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      fecha_apertura: desdeInputLocal(apertura),
      fecha_cierre: desdeInputLocal(cierre),
      alcance: { ...alcance, cedulas: cedulasIngresadas() },
      campos: clavesDeSecciones(secciones),
      obligatorio,
      dias_recordatorio: dias,
      notificar_al_abrir: avisos.abrir,
      notificar_recordatorios: avisos.recordatorios,
      notificar_prorrogas: avisos.prorrogas,
      notificar_al_cerrar: avisos.cierre,
    });
  }

  const errorServidor = (campo: string) => erroresServidor?.[campo]?.[0];
  const correosActivos = Object.values(avisos).filter(Boolean).length;

  return (
    <Dialog open onOpenChange={(abierto) => (!abierto ? onCerrar() : undefined)}>
      <DialogContent id="formulario-proceso" className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{proceso ? "Editar proceso" : "Nuevo proceso de actualización"}</DialogTitle>
          <DialogDescription>
            {soloAvisos
              ? "El proceso está abierto: puede cambiar el mensaje y los recordatorios, no su configuración."
              : "Paso 1 define qué, cuándo, a quién y qué datos; el paso 2 los avisos y el mensaje."}
          </DialogDescription>
        </DialogHeader>

        {!soloAvisos ? (
          <ol
            aria-label="Pasos del formulario"
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            <li
              aria-current={paso === 1 ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 font-medium ${
                paso === 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-white/20">
                1
              </span>
              Configuración
            </li>
            <span aria-hidden className="text-muted-foreground">
              →
            </span>
            <li
              aria-current={paso === 2 ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 font-medium ${
                paso === 2 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-white/20">
                2
              </span>
              Avisos y mensaje
            </li>
          </ol>
        ) : null}

        {paso === 1 ? (
          <div className="grid gap-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-base font-medium">Nombre del proceso</span>
                <Input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  maxLength={160}
                  placeholder="Ej. Actualización de expedientes 2026"
                />
                {errorServidor("nombre") ? (
                  <span className="text-sm text-danger">{errorServidor("nombre")}</span>
                ) : null}
              </label>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="proceso-apertura">Apertura</Label>
                <CampoFechaHora id="proceso-apertura" valor={apertura} onCambiar={setApertura} />
                {errorServidor("fecha_apertura") ? (
                  <span className="text-sm text-danger">{errorServidor("fecha_apertura")}</span>
                ) : null}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="proceso-cierre">Cierre</Label>
                <CampoFechaHora
                  id="proceso-cierre"
                  valor={cierre}
                  onCambiar={setCierre}
                  min={apertura}
                />
                {errorServidor("fecha_cierre") ? (
                  <span className="text-sm text-danger">{errorServidor("fecha_cierre")}</span>
                ) : null}
              </div>
            </div>

            <fieldset className="grid gap-3 rounded-xl border p-4">
              <legend className="px-1 text-base font-semibold">Población y alcance</legend>
              <p className="text-sm text-muted-foreground">
                A quiénes se les abrirá la ventana. Puede incluir personal activo y pasivo; si elige
                «todos», el proceso aplica a toda la condición marcada.
              </p>
              <div className="flex flex-wrap gap-4">
                <span className="text-sm font-medium text-muted-foreground">Condición:</span>
                {(
                  [
                    ["ACTIVO", "Personal activo"],
                    ["PASIVO", "Personal pasivo"],
                  ] as const
                ).map(([valor, texto]) => (
                  <label key={valor} className="flex items-center gap-2 text-base">
                    <Checkbox
                      checked={alcance.condiciones.includes(valor)}
                      onCheckedChange={(marcado) =>
                        setAlcance((p) => ({
                          ...p,
                          condiciones:
                            marcado === true
                              ? [...new Set([...p.condiciones, valor])]
                              : p.condiciones.filter((c) => c !== valor),
                        }))
                      }
                    />
                    {texto}
                  </label>
                ))}
              </div>
              <RadioGroup
                value={alcance.todos ? "todos" : "unidades"}
                onValueChange={(valor) => setAlcance((p) => ({ ...p, todos: valor === "todos" }))}
                className="flex flex-wrap gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="todos" id="alcance-todos" />
                  <Label htmlFor="alcance-todos" className="font-normal">
                    Todos los trabajadores de la condición marcada
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="unidades" id="alcance-unidades" />
                  <Label htmlFor="alcance-unidades" className="font-normal">
                    Seleccionar unidades o cédulas
                  </Label>
                </div>
              </RadioGroup>
              {!alcance.todos ? (
                <div className="grid gap-3">
                  <SelectorAlcance
                    catalogo={catalogo.data}
                    alcance={alcance}
                    onCambiar={setAlcance}
                  />
                  <div className="flex flex-col gap-1.5">
                    <span className="text-base font-medium">Trabajadores específicos</span>
                    <SelectorTrabajadores
                      seleccionadas={cedulas}
                      onCambiar={setCedulas}
                      condiciones={alcance.condiciones}
                    />
                  </div>
                </div>
              ) : null}
              <label className="flex items-center gap-2 text-base">
                <Checkbox
                  checked={alcance.solo_incompletos}
                  onCheckedChange={(marcado) =>
                    setAlcance((p) => ({ ...p, solo_incompletos: marcado === true }))
                  }
                />
                Solo trabajadores con datos básicos incompletos (correo, teléfono o foto)
              </label>
            </fieldset>

            <fieldset className="grid gap-3 rounded-xl border p-4">
              <legend className="px-1 text-base font-semibold">Datos a actualizar</legend>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="max-w-[60ch] text-sm text-muted-foreground">
                  Elija las secciones del expediente que el trabajador podrá actualizar. Se
                  habilitan todos los campos de cada sección.
                </p>
                <label className="flex items-center gap-2 text-base font-medium">
                  <Checkbox
                    checked={secciones.length === TOTAL_SECCIONES}
                    onCheckedChange={(marcado) =>
                      setSecciones(marcado === true ? SECCIONES_SELECCION.map((s) => s.codigo) : [])
                    }
                  />
                  Todos los datos
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {SECCIONES_SELECCION.map((seccion) => {
                  const marcada = secciones.includes(seccion.codigo);
                  return (
                    <label
                      key={seccion.codigo}
                      className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 transition-colors ${
                        marcada ? "border-primary bg-secondary" : "hover:bg-muted"
                      }`}
                    >
                      <Checkbox
                        checked={marcada}
                        onCheckedChange={(valor) => alternarSeccion(seccion.codigo, valor === true)}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{seccion.nombre}</span>
                        <span className="block text-xs text-muted-foreground">
                          {seccion.resumen ?? `${seccion.claves.length} campos`}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="text-sm text-muted-foreground">
                {secciones.length === 0
                  ? "Ninguna sección seleccionada."
                  : `${secciones.length} de ${TOTAL_SECCIONES} secciones seleccionadas.`}
              </p>
              {errorServidor("campos") ? (
                <span className="text-sm text-danger">{errorServidor("campos")}</span>
              ) : null}
              <label className="flex items-start gap-2 border-t pt-3 text-base">
                <Checkbox
                  checked={obligatorio}
                  onCheckedChange={(valor) => setObligatorio(valor === true)}
                  className="mt-1"
                />
                <span>
                  Marcar la actualización como obligatoria en el aviso
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    No bloquea trámites ni marca incumplimiento: el avance se sigue en la cobertura
                    del proceso.
                  </span>
                </span>
              </label>
            </fieldset>

            {error ? (
              <p
                role="alert"
                className="rounded-md bg-danger-soft px-3 py-2 text-sm font-medium text-danger"
              >
                {error}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-5">
            {soloAvisos ? (
              <p className="rounded-lg bg-info-soft px-3 py-2 text-sm text-info">
                {formatearFecha(proceso?.fecha_apertura)} → {formatearFecha(proceso?.fecha_cierre)}{" "}
                · {resumenAlcance(alcance, proceso?.alcance.cedulas ?? [])} · {secciones.length} de{" "}
                {TOTAL_SECCIONES} secciones
              </p>
            ) : null}

            <div className="grid gap-4 rounded-xl border p-4">
              <SelectorDiasRecordatorio valor={dias} onCambiar={setDias} />
              <div className="grid gap-2 border-t pt-3">
                <p className="text-base font-semibold">Avisos por correo</p>
                <p className="text-sm text-muted-foreground">
                  El aviso en el sistema se envía siempre. Por defecto no se envía correo: active
                  solo los hitos en los que quiera que el trabajador también reciba un correo.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      ["abrir", "Al abrir el proceso"],
                      ["recordatorios", "Recordatorios de cierre"],
                      ["prorrogas", "Al conceder prórrogas"],
                      ["cierre", "Al cerrar el proceso"],
                    ] as const
                  ).map(([clave, texto]) => (
                    <label
                      key={clave}
                      className={`flex items-center gap-2 text-sm ${
                        soloAvisos && clave !== "recordatorios" ? "opacity-60" : ""
                      }`}
                    >
                      <Checkbox
                        checked={avisos[clave]}
                        onCheckedChange={(valor) =>
                          setAvisos((p) => ({ ...p, [clave]: valor === true }))
                        }
                        disabled={soloAvisos && clave !== "recordatorios"}
                      />
                      {texto}
                    </label>
                  ))}
                </div>
                {soloAvisos ? (
                  <p className="text-sm text-muted-foreground">
                    En un proceso abierto solo puede cambiar los recordatorios y su correo.
                  </p>
                ) : null}
              </div>
            </div>

            <label className="flex flex-col gap-1.5 rounded-xl border p-4">
              <span className="text-base font-semibold">
                Mensaje para los trabajadores (opcional)
              </span>
              <span className="text-sm text-muted-foreground">
                Se incluye en la notificación del proceso. Puede editarlo más adelante.
              </span>
              <Textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                maxLength={1000}
                rows={2}
                placeholder="Ej. Actualice su información de contacto y vivienda antes del cierre."
              />
            </label>

            {!soloAvisos ? (
              <div className="rounded-xl border bg-muted/50 p-4">
                <p className="text-base font-semibold">Resumen antes de crear</p>
                <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Vigencia</dt>
                    <dd>
                      {formatearFecha(desdeInputLocal(apertura))} →{" "}
                      {formatearFecha(desdeInputLocal(cierre))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Población</dt>
                    <dd>{resumenAlcance(alcance, cedulasIngresadas())}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Datos</dt>
                    <dd>
                      {secciones.length === TOTAL_SECCIONES
                        ? "Todos los datos"
                        : `${secciones.length} de ${TOTAL_SECCIONES} secciones`}
                      {secciones.length > 0 && secciones.length < TOTAL_SECCIONES
                        ? `: ${secciones.map(nombreSeccion).join(", ")}`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Recordatorios</dt>
                    <dd>{dias.length ? dias.join(", ") + " días antes" : "Sin recordatorios"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Correo</dt>
                    <dd>{correosActivos} de 4 hitos</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Obligatorio</dt>
                    <dd>{obligatorio ? "Sí" : "No"}</dd>
                  </div>
                </dl>
              </div>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="rounded-md bg-danger-soft px-3 py-2 text-sm font-medium text-danger"
              >
                {error}
              </p>
            ) : null}
            {proceso ? (
              <p className="text-sm text-muted-foreground">
                <CalendarClock aria-hidden className="mr-1 inline size-4" />
                Creado {formatearFecha(proceso.fecha_apertura)}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter className="sticky bottom-0 gap-2 border-t bg-card pt-3">
          {soloAvisos ? (
            <>
              <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
                Cancelar
              </Button>
              <Button type="button" onClick={guardar} disabled={pendiente}>
                {pendiente ? (
                  <Loader2 aria-hidden className="animate-spin" />
                ) : (
                  <Check aria-hidden />
                )}
                Guardar cambios
              </Button>
            </>
          ) : paso === 1 ? (
            <>
              <Button type="button" variant="outline" onClick={onCerrar} disabled={pendiente}>
                Cancelar
              </Button>
              <Button type="button" onClick={continuar} disabled={pendiente}>
                Continuar <ArrowRight aria-hidden />
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setPaso(1);
                }}
                disabled={pendiente}
              >
                <ArrowLeft aria-hidden /> Atrás
              </Button>
              <Button type="button" onClick={guardar} disabled={pendiente}>
                {pendiente ? (
                  <Loader2 aria-hidden className="animate-spin" />
                ) : (
                  <Check aria-hidden />
                )}
                {proceso ? "Guardar cambios" : "Crear proceso"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
