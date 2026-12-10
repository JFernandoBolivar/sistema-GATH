"use client";

import { useMemo, useRef, useState } from "react";
import { AlertTriangle, FileText, FileUp } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { FirmanteDocumento, ModoPlantilla, PlantillaCompleta, ProcesoPlantilla } from "../../domain/entities/plantilla";
import { validarMetadatosPlantilla } from "../../domain/lib/esquemas";
import { crearPlantillaAction } from "../../infrastructure/actions/documentos-actions";
import { SelectSimple } from "./select-simple";
import { SelectorProceso } from "./selector-proceso";
import { ETIQUETA_FIRMANTE } from "../lib/etiquetas";

const MODOS: { valor: ModoPlantilla; titulo: string; texto: string; icono: typeof FileText }[] = [
  {
    valor: "formulario",
    titulo: "Formulario propio de CONATEL",
    texto: "Con bloques: secciones, campos, tablas, foto y firmas.",
    icono: FileText,
  },
  {
    valor: "pdf_overlay",
    titulo: "Formato de terceros sobre un PDF",
    texto: "Suba el PDF oficial y coloque los datos encima.",
    icono: FileUp,
  },
];

const MAX_NOMBRE = 160;
const MAX_CODIGO = 60;
const MAX_DESCRIPCION = 400;

/** Convierte un nombre libre en un código válido (MAYÚSCULAS, números, guion y guion bajo). */
export function codigoDesdeNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, MAX_CODIGO);
}

/** Limpia lo escrito en el código: mayúsculas y solo caracteres admitidos por el backend. */
function limpiarCodigo(valor: string): string {
  return valor
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, MAX_CODIGO);
}

/** Une espacios repetidos y quita los extremos al salir del campo. */
function normalizarNombre(valor: string): string {
  return valor.replace(/\s+/g, " ").trimStart();
}

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** Procesos disponibles (catálogo del backend). */
  procesos: readonly ProcesoPlantilla[];
  /** Proceso con el que se abre el diálogo (p. ej. desde una alerta de plantilla faltante). */
  procesoInicial?: string;
  /** Códigos ya usados, para avisar antes de enviar (el servidor sigue siendo la autoridad). */
  codigosExistentes?: readonly string[];
  onCreada: (p: PlantillaCompleta) => void;
}

export function CrearPlantillaDialog({
  abierto,
  onCerrar,
  procesos,
  procesoInicial,
  codigosExistentes = [],
  onCreada,
}: Props) {
  const [modo, setModo] = useState<ModoPlantilla>("formulario");
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [codigoManual, setCodigoManual] = useState(false);
  const [descripcion, setDescripcion] = useState("");
  const [procesoElegido, setProcesoElegido] = useState<string>(procesoInicial ?? "");
  const proceso = procesoElegido;
  const [firmante, setFirmante] = useState<FirmanteDocumento>("postulante");
  const [firmaClic, setFirmaClic] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroresServidor, setErroresServidor] = useState<Record<string, string[]>>({});
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [intentado, setIntentado] = useState(false);
  const resumenRef = useRef<HTMLDivElement>(null);

  const codigoDuplicado = useMemo(
    () => codigo.length > 0 && codigosExistentes.some((c) => c.toUpperCase() === codigo),
    [codigo, codigosExistentes],
  );

  const errores = useMemo(
    () =>
      validarMetadatosPlantilla(
        { codigo, nombre, descripcion, proceso, firmante, requiere_firma_clic: firmaClic },
        procesos,
      ),
    [codigo, nombre, descripcion, proceso, firmante, firmaClic, procesos],
  );

  const mensaje = (ruta: string): string | undefined => {
    if (ruta === "codigo" && codigoDuplicado) return "Ya existe una plantilla con ese código.";
    return errores.find((e) => e.ruta === ruta)?.mensaje ?? erroresServidor[ruta]?.[0];
  };

  /** Solo se muestra el error de un campo que ya se tocó o tras intentar enviar. */
  const errorVisible = (ruta: string): string | undefined =>
    tocados[ruta] || intentado || erroresServidor[ruta] ? mensaje(ruta) : undefined;

  const errorEnvio = codigoDuplicado
    ? "Ya existe una plantilla con ese código."
    : errores[0]?.mensaje;

  const marcarTocado = (ruta: string) => setTocados((prev) => ({ ...prev, [ruta]: true }));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    if (errores.length > 0 || codigoDuplicado) {
      toast.error(errorEnvio ?? "Revise los datos de la plantilla.");
      resumenRef.current?.focus();
      return;
    }
    setErroresServidor({});
    setEnviando(true);
    const r = await crearPlantillaAction({
      codigo,
      nombre,
      descripcion,
      modo,
      proceso,
      firmante,
      requiere_firma_clic: firmaClic,
    });
    setEnviando(false);
    if (!r.success) {
      setErroresServidor(r.errores ?? {});
      toast.error(r.status === 409 ? "Ya existe una plantilla con ese código." : r.error);
      return;
    }
    toast.success("Plantilla creada como borrador.");
    onCreada(r.data);
  };

  const hayError = errores.length > 0 || codigoDuplicado;

  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && !enviando && onCerrar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nueva plantilla de documento</DialogTitle>
          <DialogDescription>
            Elija el tipo de documento y complete los datos básicos. Podrá diseñarla enseguida.
          </DialogDescription>
        </DialogHeader>
        <form id="crear-plantilla" onSubmit={enviar} className="grid gap-4" noValidate>
          {intentado && hayError ? (
            <div
              ref={resumenRef}
              tabIndex={-1}
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive outline-none focus-visible:ring-2 focus-visible:ring-destructive/40"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{errorEnvio ?? "Revise los datos marcados."}</span>
            </div>
          ) : null}

          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">Tipo de documento</legend>
            {MODOS.map((m) => {
              const Icono = m.icono;
              const activo = modo === m.valor;
              return (
                <button
                  type="button"
                  key={m.valor}
                  aria-pressed={activo}
                  onClick={() => setModo(m.valor)}
                  className={cn(
                    "flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    activo ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent/40",
                  )}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Icono className="size-5 text-primary" aria-hidden /> {m.titulo}
                  </span>
                  <span className="text-sm text-muted-foreground">{m.texto}</span>
                </button>
              );
            })}
          </fieldset>

          <section aria-labelledby="nueva-identificacion" className="grid gap-4">
            <h3 id="nueva-identificacion" className="text-sm font-semibold text-foreground">
              Identificación
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5 sm:col-span-2">
                <div className="flex items-baseline justify-between gap-3">
                  <Label htmlFor="nueva-nombre">Nombre</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {nombre.length}/{MAX_NOMBRE}
                  </span>
                </div>
                <Input
                  id="nueva-nombre"
                  value={nombre}
                  maxLength={MAX_NOMBRE}
                  required
                  autoFocus
                  aria-invalid={Boolean(errorVisible("nombre"))}
                  aria-describedby="nueva-nombre-error"
                  onChange={(e) => {
                    const valor = normalizarNombre(e.target.value);
                    setNombre(valor);
                    if (!codigoManual) setCodigo(codigoDesdeNombre(valor));
                  }}
                  onBlur={() => {
                    setNombre((v) => v.replace(/\s+/g, " ").trim());
                    marcarTocado("nombre");
                  }}
                  placeholder="Planilla de itinerancia"
                />
                <p id="nueva-nombre-error" className={cn("text-sm text-destructive", !errorVisible("nombre") && "hidden")}>
                  {errorVisible("nombre")}
                </p>
              </div>

              <div className="grid gap-1.5 sm:col-span-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <Label htmlFor="nueva-codigo">Código</Label>
                  <span className="flex items-baseline gap-3">
                    {codigoManual && nombre.trim() ? (
                      <button
                        type="button"
                        className="text-xs text-primary underline decoration-dotted underline-offset-2 hover:text-primary/80 focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        onClick={() => {
                          setCodigoManual(false);
                          setCodigo(codigoDesdeNombre(nombre));
                        }}
                      >
                        Generar desde el nombre
                      </button>
                    ) : null}
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {codigo.length}/{MAX_CODIGO}
                    </span>
                  </span>
                </div>
                <Input
                  id="nueva-codigo"
                  value={codigo}
                  maxLength={MAX_CODIGO}
                  required
                  className="font-mono"
                  spellCheck={false}
                  autoCapitalize="characters"
                  aria-invalid={Boolean(errorVisible("codigo"))}
                  aria-describedby="nueva-codigo-ayuda nueva-codigo-error"
                  onChange={(e) => {
                    setCodigoManual(true);
                    setCodigo(limpiarCodigo(e.target.value));
                  }}
                  onBlur={() => marcarTocado("codigo")}
                  placeholder="PLANILLA_ITINERANCIA"
                />
                <p id="nueva-codigo-ayuda" className="text-xs text-muted-foreground">
                  Mayúsculas, números, guion y guion bajo. Identifica la plantilla y no cambia tras publicarla.
                </p>
                <p id="nueva-codigo-error" className={cn("text-sm text-destructive", !errorVisible("codigo") && "hidden")}>
                  {errorVisible("codigo")}
                </p>
              </div>

              <div className="grid gap-1.5 sm:col-span-2">
                <div className="flex items-baseline justify-between gap-3">
                  <Label htmlFor="nueva-descripcion">Descripción (opcional)</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {descripcion.length}/{MAX_DESCRIPCION}
                  </span>
                </div>
                <Textarea
                  id="nueva-descripcion"
                  value={descripcion}
                  maxLength={MAX_DESCRIPCION}
                  mostrarContador={false}
                  onChange={(e) => setDescripcion(e.target.value)}
                  onBlur={() => marcarTocado("descripcion")}
                  rows={2}
                  className="h-20"
                  aria-invalid={Boolean(errorVisible("descripcion"))}
                  aria-describedby="nueva-descripcion-ayuda"
                  placeholder="Para qué sirve y cuándo se entrega este documento."
                />
                <p id="nueva-descripcion-ayuda" className="text-xs text-muted-foreground">
                  Se muestra en la biblioteca para ayudarle a reconocer la plantilla.
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="nueva-uso" className="grid gap-4">
            <h3 id="nueva-uso" className="text-sm font-semibold text-foreground">
              Dónde y cómo se usa
            </h3>
            <SelectorProceso
              id="nueva-proceso"
              procesos={procesos}
              valor={proceso}
              onCambio={(valor) => {
                setProcesoElegido(valor);
                marcarTocado("proceso");
              }}
              error={errorVisible("proceso")}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Quién firma</Label>
                <SelectSimple
                  valor={firmante}
                  onCambio={(v) => setFirmante(v as FirmanteDocumento)}
                  opciones={Object.entries(ETIQUETA_FIRMANTE).map(([valor, etiqueta]) => ({ valor, etiqueta }))}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div>
                  <Label htmlFor="nueva-firma-clic">Requiere firma por clic</Label>
                  <p className="text-xs text-muted-foreground">El firmante acepta con un clic en lugar de firmar a mano.</p>
                </div>
                <Switch id="nueva-firma-clic" checked={firmaClic} onCheckedChange={setFirmaClic} />
              </div>
            </div>
          </section>

          <DialogFooter className="sticky bottom-0 z-10 -mx-1 gap-2 border-t bg-background px-1 pt-3">
            <Button type="button" variant="outline" onClick={onCerrar} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || !nombre.trim() || !codigo.trim() || !proceso}>
              {enviando ? "Creando…" : "Crear y diseñar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
