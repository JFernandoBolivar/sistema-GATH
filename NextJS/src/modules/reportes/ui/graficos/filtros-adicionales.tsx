"use client";

import { useRef } from "react";
import {
  CalendarRange,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  HeartPulse,
  MapPin,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/shared/ui/components/badge";

import type { FiltrosGraficoTipo } from "../schema/schema-filtros-graficos";

export type GrupoAdicionalId = "edad" | "formacion" | "ubicacion" | "vivienda";

export interface GrupoAdicional {
  id: GrupoAdicionalId;
  titulo: string;
  descripcion: string;
  icono: LucideIcon;
  claves: Array<keyof FiltrosGraficoTipo>;
}

export const GRUPOS_ADICIONALES: GrupoAdicional[] = [
  {
    id: "edad",
    titulo: "Edad y antigüedad",
    descripcion: "Rango de edad, años de servicio (APN) y fecha de ingreso.",
    icono: CalendarRange,
    claves: [
      "edad_min",
      "edad_max",
      "apn_min",
      "apn_max",
      "fecha_ingreso_Desde",
      "fecha_ingreso_Hasta",
    ],
  },
  {
    id: "formacion",
    titulo: "Formación",
    descripcion: "Nivel académico y carrera profesional.",
    icono: GraduationCap,
    claves: ["nivel_academico_id", "carrera_id"],
  },
  {
    id: "ubicacion",
    titulo: "Ubicación",
    descripcion: "País, región, estado y municipio de residencia.",
    icono: MapPin,
    claves: ["pais_id", "region_id", "estado_id", "municipio_id"],
  },
  {
    id: "vivienda",
    titulo: "Vivienda y salud",
    descripcion: "Condición de vivienda, discapacidad, grupo sanguíneo y patología.",
    icono: HeartPulse,
    claves: ["condicion_vivienda_id", "discapacidad_id", "grupo_sanguineo_id", "patologia_id"],
  },
];

/** Cuenta cuántos filtros de un grupo tienen un valor distinto de vacío. */
export function contarActivosGrupo(
  filtros: FiltrosGraficoTipo,
  claves: Array<keyof FiltrosGraficoTipo>,
): number {
  return claves.reduce((total, clave) => {
    const valor = filtros[clave];
    return total + (valor !== undefined && valor !== "" ? 1 : 0);
  }, 0);
}

interface FiltrosAdicionalesProps {
  abierto: boolean;
  onAlternar: () => void;
  filtros: FiltrosGraficoTipo;
  grupoActivo: GrupoAdicionalId;
  onCambiarGrupo: (grupo: GrupoAdicionalId) => void;
  children: React.ReactNode;
}

/**
 * Bloque plegable de filtros secundarios.
 *
 * La cabecera es un botón completo, con borde, ícono y acción visible, para que
 * se reconozca como algo que se puede abrir. Al desplegarse muestra una sola
 * categoría a la vez en pestañas: evita saturar la pantalla con todos los
 * campos y mantiene visibles los filtros activos en cada categoría.
 */
export function FiltrosAdicionales({
  abierto,
  onAlternar,
  filtros,
  grupoActivo,
  onCambiarGrupo,
  children,
}: FiltrosAdicionalesProps) {
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([]);

  const activosPorGrupo = Object.fromEntries(
    GRUPOS_ADICIONALES.map((grupo) => [grupo.id, contarActivosGrupo(filtros, grupo.claves)]),
  ) as Record<GrupoAdicionalId, number>;
  const totalActivos = Object.values(activosPorGrupo).reduce(
    (total, cantidad) => total + cantidad,
    0,
  );
  const grupo = GRUPOS_ADICIONALES.find((item) => item.id === grupoActivo) ?? GRUPOS_ADICIONALES[0];

  const manejarTeclado = (evento: React.KeyboardEvent<HTMLButtonElement>, indiceActual: number) => {
    const total = GRUPOS_ADICIONALES.length;
    let indiceDestino: number | null = null;

    if (evento.key === "ArrowRight" || evento.key === "ArrowDown") {
      indiceDestino = (indiceActual + 1) % total;
    } else if (evento.key === "ArrowLeft" || evento.key === "ArrowUp") {
      indiceDestino = (indiceActual - 1 + total) % total;
    } else if (evento.key === "Home") {
      indiceDestino = 0;
    } else if (evento.key === "End") {
      indiceDestino = total - 1;
    }

    if (indiceDestino === null) return;
    evento.preventDefault();
    const siguiente = GRUPOS_ADICIONALES[indiceDestino];
    onCambiarGrupo(siguiente.id);
    tabsRef.current[indiceDestino]?.focus();
  };

  return (
    <section
      aria-label="Filtros adicionales"
      className={cn(
        "col-span-full overflow-hidden rounded-xl border bg-card shadow-2xs transition-colors",
        abierto ? "border-primary/25" : "border-border/80",
      )}
    >
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        aria-controls={abierto ? "filtros-adicionales-contenido" : undefined}
        className={cn(
          "group flex w-full items-center justify-between gap-3 px-4 py-3 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 sm:gap-4",
          abierto
            ? "bg-primary/[0.04] hover:bg-primary/[0.07]"
            : "bg-muted/20 hover:bg-primary/[0.045]",
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-lg border transition-colors",
              abierto || totalActivos > 0
                ? "border-primary/20 bg-primary/10 text-primary"
                : "border-border/70 bg-background text-muted-foreground group-hover:border-primary/25 group-hover:bg-primary/10 group-hover:text-primary",
            )}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold leading-5 text-foreground">Más filtros</span>
              {totalActivos > 0 ? (
                <Badge
                  variant="secondary"
                  className="h-5 border-primary/20 bg-primary/10 px-2 text-[11px] font-semibold text-primary"
                >
                  {totalActivos} {totalActivos === 1 ? "activo" : "activos"}
                </Badge>
              ) : (
                <span className="text-xs font-normal text-muted-foreground">Opcionales</span>
              )}
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
              Edad, años de servicio (APN), formación, ubicación, vivienda y salud.
            </span>
          </span>
        </span>
        <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-semibold text-primary shadow-2xs transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground sm:px-3">
          <span>{abierto ? "Ocultar" : "Mostrar"}</span>
          {abierto ? (
            <ChevronUp className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown
              className="size-3.5 transition-transform group-hover:translate-y-0.5"
              aria-hidden="true"
            />
          )}
        </span>
      </button>

      {abierto ? (
        <div
          id="filtros-adicionales-contenido"
          className="border-t border-border/60 bg-muted/15 p-4"
        >
          <div
            role="tablist"
            aria-label="Categorías de filtros adicionales"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {GRUPOS_ADICIONALES.map((item, indice) => {
              const Icono = item.icono;
              const activa = item.id === grupoActivo;
              const activos = activosPorGrupo[item.id];
              return (
                <button
                  key={item.id}
                  ref={(nodo) => {
                    tabsRef.current[indice] = nodo;
                  }}
                  id={`filtro-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  aria-controls={`filtro-panel-${item.id}`}
                  tabIndex={activa ? 0 : -1}
                  onClick={() => onCambiarGrupo(item.id)}
                  onKeyDown={(evento) => manejarTeclado(evento, indice)}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-3",
                    activa
                      ? "border-primary/35 bg-card text-primary shadow-2xs"
                      : "border-transparent text-muted-foreground hover:border-border/80 hover:bg-card/80 hover:text-foreground",
                  )}
                >
                  <Icono className="size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 leading-tight">{item.titulo}</span>
                  {activos > 0 ? (
                    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold tabular-nums text-primary-foreground">
                      {activos}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div
            id={`filtro-panel-${grupo.id}`}
            role="tabpanel"
            aria-labelledby={`filtro-tab-${grupo.id}`}
            tabIndex={0}
            className="mt-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <p className="text-xs leading-relaxed text-muted-foreground">{grupo.descripcion}</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
