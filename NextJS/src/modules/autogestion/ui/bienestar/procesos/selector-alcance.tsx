"use client";

import { useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { cn } from "@/lib/utils";
import type {
  AlcanceDTO,
  CatalogoAlcanceDTO,
  UnidadDTO,
} from "../../../application/dtos/proceso-dto";

type Nivel = "dependencias" | "direcciones" | "direccionesLinea" | "coordinaciones";

const CAMPO_ALCANCE: Record<
  Nivel,
  "dependencias" | "direcciones" | "direcciones_linea" | "coordinaciones"
> = {
  dependencias: "dependencias",
  direcciones: "direcciones",
  direccionesLinea: "direcciones_linea",
  coordinaciones: "coordinaciones",
};

const NIVELES: {
  clave: Nivel;
  titulo: string;
  ayuda: string;
  padre?: Nivel;
}[] = [
  { clave: "dependencias", titulo: "Dependencia", ayuda: "Nivel superior" },
  { clave: "direcciones", titulo: "Dirección general", ayuda: "Agrupadas por dependencia", padre: "dependencias" },
  { clave: "direccionesLinea", titulo: "Dirección de línea", ayuda: "Agrupadas por dirección general", padre: "direcciones" },
  { clave: "coordinaciones", titulo: "Coordinación", ayuda: "Agrupadas por dirección de línea", padre: "direccionesLinea" },
];

function padreDe(nivel: Nivel, unidad: UnidadDTO): number | undefined {
  if (nivel === "direcciones") return unidad.dependenciaId;
  if (nivel === "direccionesLinea") return unidad.direccionGeneralId;
  if (nivel === "coordinaciones") return unidad.direccionLineaId;
  return undefined;
}

/**
 * Selector jerárquico del alcance organizativo: al marcar un nivel se habilitan sus hijos,
 * cada panel tiene buscador y la selección de un padre absorbe (y limpia) la de sus descendientes.
 */
export function SelectorAlcance({
  catalogo,
  alcance,
  onCambiar,
  disabled,
}: {
  catalogo: CatalogoAlcanceDTO | undefined;
  alcance: AlcanceDTO;
  onCambiar: (alcance: AlcanceDTO) => void;
  disabled?: boolean;
}) {
  const [busquedas, setBusquedas] = useState<Record<Nivel, string>>({
    dependencias: "",
    direcciones: "",
    direccionesLinea: "",
    coordinaciones: "",
  });

  const unidades: Record<Nivel, UnidadDTO[]> = {
    dependencias: catalogo?.dependencias ?? [],
    direcciones: catalogo?.direcciones ?? [],
    direccionesLinea: catalogo?.direccionesLinea ?? [],
    coordinaciones: catalogo?.coordinaciones ?? [],
  };
  const seleccion: Record<Nivel, number[]> = {
    dependencias: alcance.dependencias,
    direcciones: alcance.direcciones,
    direccionesLinea: alcance.direcciones_linea,
    coordinaciones: alcance.coordinaciones,
  };

  function opcionesVisibles(nivel: Nivel): UnidadDTO[] {
    const padre = NIVELES.find((n) => n.clave === nivel)?.padre;
    const base = unidades[nivel];
    const filtradasPorPadre = padre
      ? base.filter((u) => {
          const idPadre = padreDe(nivel, u);
          if (!idPadre) return false;
          return seleccion[padre].includes(idPadre);
        })
      : base;
    const texto = busquedas[nivel].trim().toLowerCase();
    return texto
      ? filtradasPorPadre.filter((u) => u.nombre.toLowerCase().includes(texto))
      : filtradasPorPadre;
  }

  /** Opciones del nivel agrupadas por su padre, para saber a qué oficina pertenece cada una. */
  function gruposVisibles(nivel: Nivel): { padre: UnidadDTO | null; opciones: UnidadDTO[] }[] {
    const meta = NIVELES.find((n) => n.clave === nivel);
    const opciones = opcionesVisibles(nivel);
    if (!meta?.padre) return [{ padre: null, opciones }];
    return unidades[meta.padre]
      .filter((unidad) => seleccion[meta.padre!].includes(unidad.id))
      .map((unidad) => ({
        padre: unidad,
        opciones: opciones.filter((opcion) => padreDe(nivel, opcion) === unidad.id),
      }))
      .filter((grupo) => grupo.opciones.length > 0);
  }

  function alternar(nivel: Nivel, unidad: UnidadDTO, marcada: boolean) {
    const actual = new Set(seleccion[nivel]);
    if (marcada) actual.add(unidad.id);
    else actual.delete(unidad.id);
    onCambiar({ ...alcance, [CAMPO_ALCANCE[nivel]]: [...actual] });
  }

  function marcarVisibles(nivel: Nivel) {
    const visibles = opcionesVisibles(nivel).map((u) => u.id);
    if (visibles.length === 0) return;
    const actual = new Set([...seleccion[nivel], ...visibles]);
    onCambiar({ ...alcance, [CAMPO_ALCANCE[nivel]]: [...actual] });
  }

  const totalSeleccionado =
    alcance.dependencias.length +
    alcance.direcciones.length +
    alcance.direcciones_linea.length +
    alcance.coordinaciones.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2">
        <p className="text-sm text-muted-foreground">
          {totalSeleccionado === 0
            ? "Seleccione una dependencia para habilitar sus direcciones y coordinaciones."
            : `${totalSeleccionado} unidad(es) seleccionada(s). Marcar una dependencia incluye todas sus unidades; también puede marcar oficinas concretas.`}
        </p>
        {totalSeleccionado > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() =>
              onCambiar({
                ...alcance,
                dependencias: [],
                direcciones: [],
                direcciones_linea: [],
                coordinaciones: [],
              })
            }
          >
            <X aria-hidden /> Limpiar selección
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {NIVELES.map((nivel) => {
          const habilitado = !nivel.padre || seleccion[nivel.padre].length > 0;
          const opciones = opcionesVisibles(nivel.clave);
          const seleccionadas = seleccion[nivel.clave].length;
          return (
            <section
              key={nivel.clave}
              aria-label={nivel.titulo}
              className={cn(
                "flex min-w-0 flex-col gap-2 rounded-lg border p-3",
                !habilitado && "opacity-60",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="flex items-center gap-1 text-sm font-semibold">
                    {nivel.padre ? <ChevronRight aria-hidden className="size-3.5 text-muted-foreground" /> : null}
                    {nivel.titulo}
                    {seleccionadas > 0 ? (
                      <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                        {seleccionadas}
                      </span>
                    ) : null}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {habilitado ? nivel.ayuda : "Requiere el nivel anterior"}
                  </p>
                </div>
                {habilitado && opciones.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="shrink-0"
                    disabled={disabled}
                    onClick={() => marcarVisibles(nivel.clave)}
                  >
                    Marcar visibles
                  </Button>
                ) : null}
              </div>

              {habilitado ? (
                <>
                  <div className="relative">
                    <Search
                      aria-hidden
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={busquedas[nivel.clave]}
                      onChange={(e) =>
                        setBusquedas((prev) => ({ ...prev, [nivel.clave]: e.target.value }))
                      }
                      placeholder={`Buscar ${nivel.titulo.toLowerCase()}…`}
                      className="h-11 pl-9"
                      aria-label={`Buscar ${nivel.titulo}`}
                    />
                  </div>

                  <div className="max-h-52 overflow-y-auto rounded-md border bg-card p-1">
                    {opciones.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-muted-foreground">
                        {unidades[nivel.clave].length === 0
                          ? "Sin opciones."
                          : "Ninguna coincide con la búsqueda."}
                      </p>
                    ) : (
                      gruposVisibles(nivel.clave).map((grupo) => (
                        <div key={grupo.padre?.id ?? "todas"} className="mb-1 last:mb-0">
                          {grupo.padre ? (
                            <p className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              {grupo.padre.nombre}
                            </p>
                          ) : null}
                          {grupo.opciones.map((unidad) => {
                            const marcada = seleccion[nivel.clave].includes(unidad.id);
                            return (
                              <label
                                key={unidad.id}
                                className={cn(
                                  "flex items-start gap-2 rounded px-2 py-1.5 text-sm",
                                  disabled ? "cursor-default opacity-60" : "cursor-pointer hover:bg-muted",
                                )}
                              >
                                <Checkbox
                                  checked={marcada}
                                  disabled={disabled}
                                  onCheckedChange={(valor) => alternar(nivel.clave, unidad, valor === true)}
                                  className="mt-0.5"
                                />
                                <span className="min-w-0">{unidad.nombre}</span>
                              </label>
                            );
                          })}
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">
                  Seleccione una unidad del nivel anterior para ver sus opciones.
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
