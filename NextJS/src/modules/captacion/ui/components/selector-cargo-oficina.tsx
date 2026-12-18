"use client";

import { useEffect, useState } from "react";
import { Briefcase, Building2, Loader2 } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/shared/ui/components/combobox";
import {
  getCoordinacionesAction,
  getDenominacionesAction,
  getDenominacionesEspecificasAction,
  getDependenciasAction,
  getDireccionesGeneralesAction,
  getDireccionesLineaAction,
  getTiposNominaAction,
} from "@/modules/cargos/infrastructure/actions/cargos-actions";
import { aOpciones, useHijos, type Item } from "./catalogos-cargo";

export type EstadoCatalogosCargo = "cargando" | "listo" | "error";

/** Valor de la selección de cargo y oficina, reutilizado en puesto convocado y propuesta. */
export interface ValorCargoOficina {
  cargoId: number | null;
  cargoEspecificoId: number | null;
  tipoNominaId: number | null;
  dependenciaId: number | null;
  direccionGeneralId: number | null;
  direccionLineaId: number | null;
  coordinacionId: number | null;
  cargoTexto: string;
  oficinaTexto: string;
  /** Nombre y código del cargo elegido (útiles para derivar el título del puesto convocado). */
  cargoNombre?: string;
  cargoCodigo?: string;
}

export const VALOR_CARGO_OFICINA_VACIO: ValorCargoOficina = {
  cargoId: null,
  cargoEspecificoId: null,
  tipoNominaId: null,
  dependenciaId: null,
  direccionGeneralId: null,
  direccionLineaId: null,
  coordinacionId: null,
  cargoTexto: "",
  oficinaTexto: "",
};

const num = (v: string): number | null => (v ? Number(v) : null);

interface Catalogos {
  cargos: Item[];
  especificos: Item[];
  nominas: Item[];
  dependencias: Item[];
}

interface Props {
  valor: ValorCargoOficina;
  onChange: (valor: ValorCargoOficina) => void;
  /** Prefijo de los id de los controles (para asociar etiquetas únicamente). */
  idPrefijo?: string;
  errorCargo?: string;
  errorOficina?: string;
  disabled?: boolean;
  /** Si los catálogos no cargan, permitir texto libre en vez de bloquear el flujo. */
  permitirTextoLibreSiFalla?: boolean;
  onEstadoCatalogos?: (estado: EstadoCatalogosCargo) => void;
  /** Envolver los campos en las secciones «Cargo y clasificación» y «Ubicación organizativa». */
  conSecciones?: boolean;
}

/**
 * Selector único de cargo y oficina: catálogo de cargos, clasificación (cargo específico y nómina)
 * y ubicación organizativa en cascada (dependencia → dirección general → dirección de línea → coordinación).
 * Se usa igual en el puesto convocado del período y en la propuesta del expediente.
 */
export function SelectorCargoOficina({
  valor,
  onChange,
  idPrefijo = "cargo-oficina",
  errorCargo,
  errorOficina,
  disabled = false,
  permitirTextoLibreSiFalla = false,
  onEstadoCatalogos,
  conSecciones = true,
}: Props) {
  const [cat, setCat] = useState<Catalogos | null>(null);
  const [fallo, setFallo] = useState(false);
  const [catalogoParcial, setCatalogoParcial] = useState(false);

  useEffect(() => {
    let activo = true;
    onEstadoCatalogos?.("cargando");
    Promise.allSettled([
      getDenominacionesAction(),
      getDenominacionesEspecificasAction(),
      getTiposNominaAction(),
      getDependenciasAction(),
    ]).then(([rCargos, rEspecificos, rNominas, rDependencias]) => {
      if (!activo) return;
      // Cargo y dependencia son obligatorios; específico y nómina pueden fallar por permisos parciales sin bloquear.
      if (rCargos.status !== "fulfilled" || rDependencias.status !== "fulfilled") {
        setFallo(true);
        onEstadoCatalogos?.("error");
        return;
      }
      setCat({
        cargos: rCargos.value,
        dependencias: rDependencias.value,
        especificos: rEspecificos.status === "fulfilled" ? rEspecificos.value : [],
        nominas: rNominas.status === "fulfilled" ? rNominas.value : [],
      });
      setCatalogoParcial(rEspecificos.status !== "fulfilled" || rNominas.status !== "fulfilled");
      onEstadoCatalogos?.("listo");
    });
    return () => {
      activo = false;
    };
  }, [onEstadoCatalogos]);

  // Si el catálogo trae un nombre o código actualizado para el cargo elegido, sincronízalo con el valor.
  useEffect(() => {
    if (!cat || valor.cargoId === null) return;
    const item = cat.cargos.find((c) => c.id === valor.cargoId);
    if (!item) return;
    if (valor.cargoNombre === item.nombre && valor.cargoCodigo === item.codigo) return;
    onChange({ ...valor, cargoNombre: item.nombre, cargoCodigo: item.codigo });
  }, [cat, valor, onChange]);

  const generales = useHijos(valor.dependenciaId, getDireccionesGeneralesAction);
  const lineas = useHijos(valor.direccionGeneralId, getDireccionesLineaAction);
  const coordinaciones = useHijos(valor.direccionLineaId, getCoordinacionesAction);

  if (!cat && !fallo) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/20 p-3 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden /> Cargando catálogos de cargos y
        organización…
      </p>
    );
  }

  if (fallo && !cat) {
    if (!permitirTextoLibreSiFalla) {
      return (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          No se pudieron cargar los catálogos de cargos y organización. Verifique su conexión o
          permisos e intente nuevamente.
        </p>
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <p
          role="alert"
          className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm text-warning"
        >
          No se pudieron cargar los catálogos de cargos y oficinas. Describa la propuesta con texto
          libre.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Cargo propuesto *" id={`${idPrefijo}-cargo-texto`} error={errorCargo}>
            <Input
              id={`${idPrefijo}-cargo-texto`}
              value={valor.cargoTexto}
              onChange={(e) => onChange({ ...valor, cargoTexto: e.target.value })}
              maxLength={150}
              disabled={disabled}
              aria-invalid={Boolean(errorCargo)}
            />
          </Campo>
          <Campo
            etiqueta="Oficina propuesta *"
            id={`${idPrefijo}-oficina-texto`}
            error={errorOficina}
          >
            <Input
              id={`${idPrefijo}-oficina-texto`}
              value={valor.oficinaTexto}
              onChange={(e) => onChange({ ...valor, oficinaTexto: e.target.value })}
              maxLength={150}
              disabled={disabled}
              aria-invalid={Boolean(errorOficina)}
            />
          </Campo>
        </div>
      </div>
    );
  }

  if (!cat) return null;

  const avisoCatalogoParcial = catalogoParcial ? (
    <p
      role="status"
      className="rounded-lg border border-info/40 bg-info-soft p-3 text-xs text-info"
    >
      No se pudieron cargar los catálogos de cargo específico o tipo de nómina; esos campos quedan
      vacíos y puede guardar solo con el cargo y la dependencia.
    </p>
  ) : null;

  const camposClasificacion = (
    <div className="grid gap-4">
      <Campo etiqueta="Cargo *" id={`${idPrefijo}-cargo`} error={errorCargo}>
        <Combobox
          id={`${idPrefijo}-cargo`}
          options={aOpciones(cat.cargos)}
          value={valor.cargoId ? String(valor.cargoId) : ""}
          onChange={(v) => {
            const id = num(v);
            const item = cat.cargos.find((c) => c.id === id);
            onChange({
              ...valor,
              cargoId: id,
              cargoNombre: item?.nombre,
              cargoCodigo: item?.codigo,
            });
          }}
          placeholder="Seleccione el cargo"
          searchPlaceholder="Buscar cargo…"
          disabled={disabled}
          invalido={Boolean(errorCargo)}
          describedBy={errorCargo ? `${idPrefijo}-cargo-error` : undefined}
        />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cargo específico" id={`${idPrefijo}-especifico`}>
          <Combobox
            id={`${idPrefijo}-especifico`}
            options={aOpciones(cat.especificos)}
            value={valor.cargoEspecificoId ? String(valor.cargoEspecificoId) : ""}
            onChange={(v) => onChange({ ...valor, cargoEspecificoId: num(v) })}
            placeholder="Opcional"
            searchPlaceholder="Buscar cargo específico…"
            disabled={disabled}
          />
        </Campo>
        <Campo etiqueta="Tipo de nómina" id={`${idPrefijo}-nomina`}>
          <Combobox
            id={`${idPrefijo}-nomina`}
            options={aOpciones(cat.nominas)}
            value={valor.tipoNominaId ? String(valor.tipoNominaId) : ""}
            onChange={(v) => onChange({ ...valor, tipoNominaId: num(v) })}
            placeholder="Opcional"
            searchPlaceholder="Buscar nómina…"
            disabled={disabled}
          />
        </Campo>
      </div>
    </div>
  );

  const camposOficina = (
    <div className="grid gap-4">
      <Campo etiqueta="Dependencia *" id={`${idPrefijo}-dependencia`} error={errorOficina}>
        <Combobox
          id={`${idPrefijo}-dependencia`}
          options={aOpciones(cat.dependencias)}
          value={valor.dependenciaId ? String(valor.dependenciaId) : ""}
          onChange={(v) =>
            onChange({
              ...valor,
              dependenciaId: num(v),
              direccionGeneralId: null,
              direccionLineaId: null,
              coordinacionId: null,
            })
          }
          placeholder="Seleccione la dependencia"
          searchPlaceholder="Buscar dependencia…"
          disabled={disabled}
          invalido={Boolean(errorOficina)}
          describedBy={errorOficina ? `${idPrefijo}-dependencia-error` : undefined}
        />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Dirección general / Oficina" id={`${idPrefijo}-general`}>
          <Combobox
            id={`${idPrefijo}-general`}
            options={aOpciones(generales.items)}
            value={valor.direccionGeneralId ? String(valor.direccionGeneralId) : ""}
            onChange={(v) =>
              onChange({
                ...valor,
                direccionGeneralId: num(v),
                direccionLineaId: null,
                coordinacionId: null,
              })
            }
            placeholder={
              valor.dependenciaId
                ? generales.cargando
                  ? "Cargando…"
                  : "Opcional"
                : "Elija primero la dependencia"
            }
            searchPlaceholder="Buscar…"
            disabled={disabled || !valor.dependenciaId || generales.cargando}
          />
        </Campo>
        <Campo etiqueta="Dirección de línea" id={`${idPrefijo}-linea`}>
          <Combobox
            id={`${idPrefijo}-linea`}
            options={aOpciones(lineas.items)}
            value={valor.direccionLineaId ? String(valor.direccionLineaId) : ""}
            onChange={(v) => onChange({ ...valor, direccionLineaId: num(v), coordinacionId: null })}
            placeholder={
              valor.direccionGeneralId
                ? lineas.cargando
                  ? "Cargando…"
                  : "Opcional"
                : "Elija primero la dirección general"
            }
            searchPlaceholder="Buscar…"
            disabled={disabled || !valor.direccionGeneralId || lineas.cargando}
          />
        </Campo>
        <Campo etiqueta="Coordinación" id={`${idPrefijo}-coordinacion`}>
          <Combobox
            id={`${idPrefijo}-coordinacion`}
            options={aOpciones(coordinaciones.items)}
            value={valor.coordinacionId ? String(valor.coordinacionId) : ""}
            onChange={(v) => onChange({ ...valor, coordinacionId: num(v) })}
            placeholder={
              valor.direccionLineaId
                ? coordinaciones.cargando
                  ? "Cargando…"
                  : "Opcional"
                : "Elija primero la dirección de línea"
            }
            searchPlaceholder="Buscar…"
            disabled={disabled || !valor.direccionLineaId || coordinaciones.cargando}
          />
        </Campo>
      </div>
    </div>
  );

  if (!conSecciones) {
    return (
      <div className="flex flex-col gap-4">
        {avisoCatalogoParcial}
        <div className="grid gap-5 sm:grid-cols-2">
          {camposClasificacion}
          {camposOficina}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {avisoCatalogoParcial}
      <section className="rounded-xl border border-border/70 bg-muted/15 p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Briefcase className="size-4" aria-hidden />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Cargo y clasificación</h3>
            <p className="text-xs text-muted-foreground">
              Seleccione el cargo del catálogo y, si aplica, su clasificación.
            </p>
          </div>
        </div>
        <div className="mt-4">{camposClasificacion}</div>
      </section>
      <section className="rounded-xl border border-border/70 bg-muted/15 p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building2 className="size-4" aria-hidden />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Ubicación organizativa</h3>
            <p className="text-xs text-muted-foreground">
              Indique la dependencia y, si aplica, la dirección y coordinación donde se desempeñará
              el cargo.
            </p>
          </div>
        </div>
        <div className="mt-4">{camposOficina}</div>
      </section>
    </div>
  );
}

function Campo({
  etiqueta,
  id,
  error,
  children,
}: {
  etiqueta: string;
  id: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function esCargoOficinaCompleto(
  valor: ValorCargoOficina,
  estado: EstadoCatalogosCargo,
): { cargoOk: boolean; oficinaOk: boolean } {
  if (estado === "listo") {
    return { cargoOk: valor.cargoId !== null, oficinaOk: valor.dependenciaId !== null };
  }
  if (estado === "error") {
    return { cargoOk: valor.cargoTexto.trim() !== "", oficinaOk: valor.oficinaTexto.trim() !== "" };
  }
  return { cargoOk: false, oficinaOk: false };
}
