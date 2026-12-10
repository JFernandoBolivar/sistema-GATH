"use client";

import { useState } from "react";
import useSWR from "swr";
import { Check, Search } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { VistaCargando, VistaError } from "@/shared/ui/components/vista-estados";
import { useDebouncedValor } from "@/shared/hooks/use-debounced-valor";
import type { TrabajadorAlcanceDTO } from "../../../application/dtos/proceso-dto";
import { buscarTrabajadoresAlcanceAction } from "../../../infrastructure/actions/procesos-actions";
import { ListaSeleccionados, type ItemSeleccionado } from "@/shared/ui/components/lista-seleccionados";

function nombreVisible(persona: TrabajadorAlcanceDTO): string {
  return `${persona.cedula} · ${persona.nombres} ${persona.apellidos}`.trim();
}

/** Selector múltiple con buscador de trabajadores existentes (no acepta cédulas libres). */
export function SelectorTrabajadores({
  seleccionadas,
  onCambiar,
  condiciones,
  disabled,
}: {
  seleccionadas: string[];
  onCambiar: (cedulas: string[]) => void;
  condiciones: string[];
  disabled?: boolean;
}) {
  const [texto, setTexto] = useState("");
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const q = useDebouncedValor(texto, 300);
  const sinCondicion = condiciones.length === 0;

  const lista = useSWR(
    sinCondicion ? null : ["trabajadores-alcance", q, condiciones.join(",")],
    async () => {
      const res = await buscarTrabajadoresAlcanceAction({ q, condiciones });
      if (!res.ok) throw new Error(res.mensaje);
      return res.datos;
    },
    { keepPreviousData: true },
  );

  const seleccionados = useSWR(
    seleccionadas.length === 0 || sinCondicion
      ? null
      : ["trabajadores-seleccionados", [...seleccionadas].sort().join(","), condiciones.join(",")],
    async () => {
      const res = await buscarTrabajadoresAlcanceAction({
        condiciones,
        cedulas: seleccionadas,
        limit: 50,
      });
      if (!res.ok) throw new Error(res.mensaje);
      return res.datos;
    },
  );

  function registrar(personas: TrabajadorAlcanceDTO[]) {
    if (personas.length === 0) return;
    setNombres((prev) => ({
      ...prev,
      ...Object.fromEntries(personas.map((p) => [p.cedula, nombreVisible(p)])),
    }));
  }

  function alternar(persona: TrabajadorAlcanceDTO, marcada: boolean) {
    if (marcada) registrar([persona]);
    onCambiar(
      marcada
        ? [...new Set([...seleccionadas, persona.cedula])]
        : seleccionadas.filter((c) => c !== persona.cedula),
    );
  }

  function quitar(cedula: string) {
    onCambiar(seleccionadas.filter((c) => c !== cedula));
  }

  const itemsSeleccionados: ItemSeleccionado[] = seleccionadas.map((cedula) => {
    const persona = (seleccionados.data ?? []).find((p) => p.cedula === cedula);
    return {
      id: cedula,
      etiqueta: nombres[cedula] ?? (persona ? nombreVisible(persona) : cedula),
    };
  });

  function marcarVisibles() {
    const disponibles = lista.data ?? [];
    registrar(disponibles);
    onCambiar([...new Set([...seleccionadas, ...disponibles.map((p) => p.cedula)])]);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar por cédula, nombres o apellidos…"
          className="h-11 pl-9"
          disabled={disabled || sinCondicion}
          aria-label="Buscar trabajador para el alcance"
        />
      </div>

      {sinCondicion ? (
        <p className="text-sm text-muted-foreground">
          Seleccione primero al menos una condición (activos o pasivos).
        </p>
      ) : null}

      <ListaSeleccionados
        items={itemsSeleccionados}
        onQuitar={quitar}
        onQuitarTodos={() => onCambiar([])}
        disabled={disabled}
      />

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Solo trabajadores existentes según la condición marcada.
        </p>
        {(lista.data?.length ?? 0) > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11"
            onClick={marcarVisibles}
            disabled={disabled}
          >
            <Check aria-hidden /> Marcar visibles
          </Button>
        ) : null}
      </div>

      <div className="max-h-56 overflow-y-auto rounded-lg border">
        {sinCondicion ? null : lista.isLoading && !lista.data ? (
          <div className="p-4">
            <VistaCargando mensaje="Cargando trabajadores…" onReintentar={() => lista.mutate()} />
          </div>
        ) : null}
        {lista.error ? (
          <div className="p-4">
            <VistaError
              mensaje="No se pudieron cargar los trabajadores."
              onReintentar={() => lista.mutate()}
            />
          </div>
        ) : null}
        {lista.data && lista.data.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">
            {q ? "Ningún trabajador coincide con la búsqueda." : "No hay trabajadores para esa condición."}
          </p>
        ) : null}
        {lista.data?.map((persona) => {
          const marcada = seleccionadas.includes(persona.cedula);
          return (
            <label
              key={persona.cedula}
              className={`flex items-start gap-2 border-b px-3 py-2 last:border-0 ${
                disabled ? "cursor-default opacity-60" : "cursor-pointer hover:bg-muted/50"
              }`}
            >
              <Checkbox
                checked={marcada}
                disabled={disabled}
                onCheckedChange={(valor) => alternar(persona, valor === true)}
                className="mt-0.5"
              />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{persona.cedula}</span>{" "}
                <span className="text-sm">
                  {persona.nombres} {persona.apellidos}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
