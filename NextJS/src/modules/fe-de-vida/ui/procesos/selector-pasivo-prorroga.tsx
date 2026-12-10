"use client";

import { useState } from "react";
import useSWR from "swr";
import { Check, Search } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { ListaSeleccionados, type ItemSeleccionado } from "@/shared/ui/components/lista-seleccionados";
import { VistaCargando, VistaError } from "@/shared/ui/components/vista-estados";
import { useDebouncedValor } from "@/shared/hooks/use-debounced-valor";
import type { ParticipanteProrrogaDTO } from "../../application/dtos/fe-de-vida-dto";
import { buscarParticipantesProrrogaAction } from "../../infrastructure/actions/fe-de-vida-actions";

function etiqueta(persona: ParticipanteProrrogaDTO): string {
  return `${persona.cedula} · ${persona.nombres} ${persona.apellidos}`.trim();
}

/** Selector múltiple de pasivos reales del alcance para prórrogas individuales. */
export function SelectorPasivoProrroga({
  procesoId,
  seleccionadas,
  onCambiar,
  disabled,
}: {
  procesoId: string;
  seleccionadas: string[];
  onCambiar: (cedulas: string[]) => void;
  disabled?: boolean;
}) {
  const [texto, setTexto] = useState("");
  /** Nombres ya vistos para que los chips conserven su etiqueta al cambiar la búsqueda. */
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const q = useDebouncedValor(texto, 300);

  const { data, error, isLoading, mutate } = useSWR(
    ["participantes-prorroga-fe-de-vida", procesoId, q],
    async () => {
      const res = await buscarParticipantesProrrogaAction(procesoId, q);
      if (!res.ok) throw new Error(res.mensaje);
      return res.datos;
    },
    { keepPreviousData: true },
  );

  function registrar(personas: ParticipanteProrrogaDTO[]) {
    if (personas.length === 0) return;
    setNombres((prev) => ({
      ...prev,
      ...Object.fromEntries(personas.map((persona) => [persona.cedula, etiqueta(persona)])),
    }));
  }

  const visibles = data ?? [];
  const items: ItemSeleccionado[] = seleccionadas.map((cedula) => ({
    id: cedula,
    etiqueta: nombres[cedula] ?? cedula,
  }));

  function alternar(persona: ParticipanteProrrogaDTO, marcada: boolean) {
    if (marcada) registrar([persona]);
    onCambiar(
      marcada
        ? [...new Set([...seleccionadas, persona.cedula])]
        : seleccionadas.filter((c) => c !== persona.cedula),
    );
  }

  function marcarVisibles() {
    registrar(visibles);
    onCambiar([...new Set([...seleccionadas, ...visibles.map((p) => p.cedula)])]);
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
          disabled={disabled}
          aria-label="Buscar pasivo para la prórroga"
        />
      </div>

      <ListaSeleccionados
        items={items}
        onQuitar={(cedula) => onCambiar(seleccionadas.filter((c) => c !== cedula))}
        onQuitarTodos={() => onCambiar([])}
        disabled={disabled}
      />

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Solo pasivos del alcance del proceso. Esta vista se usa cuando elige «Pasivos específicos».
        </p>
        {visibles.length > 0 ? (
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
        {isLoading && !data ? (
          <div className="p-4">
            <VistaCargando mensaje="Cargando pasivos…" onReintentar={() => mutate()} />
          </div>
        ) : null}
        {error ? (
          <div className="p-4">
            <VistaError mensaje="No se pudieron cargar los pasivos." onReintentar={() => mutate()} />
          </div>
        ) : null}
        {data && visibles.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">
            {q ? "Ningún pasivo coincide con la búsqueda." : "No hay pasivos en el alcance."}
          </p>
        ) : null}
        {visibles.map((persona) => {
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
