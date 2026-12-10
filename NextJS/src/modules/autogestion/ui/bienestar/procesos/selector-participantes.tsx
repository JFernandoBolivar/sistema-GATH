"use client";

import { useState } from "react";
import useSWR from "swr";
import { Check, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError } from "@/shared/ui/components/vista-estados";
import { useDebouncedValor } from "@/shared/hooks/use-debounced-valor";
import type { ParticipanteProcesoDTO } from "../../../application/dtos/proceso-dto";
import { PRESENTACION_ESTADO } from "../../estado-solicitud-ui";
import { buscarParticipantesProcesoAction } from "../../../infrastructure/actions/procesos-actions";
import { ListaSeleccionados, type ItemSeleccionado } from "@/shared/ui/components/lista-seleccionados";
import { formatearFecha } from "./formato";

/** Selector múltiple con buscador de trabajadores reales del proceso (no acepta cédulas libres). */
export function SelectorParticipantes({
  procesoId,
  seleccionadas,
  onCambiar,
  deshabilitado,
}: {
  procesoId: string;
  seleccionadas: string[];
  onCambiar: (cedulas: string[]) => void;
  deshabilitado?: boolean;
}) {
  const [texto, setTexto] = useState("");
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const q = useDebouncedValor(texto, 300);
  const { data, error, isLoading, mutate } = useSWR(
    ["participantes-prorroga", procesoId, q],
    async () => {
      const res = await buscarParticipantesProcesoAction(procesoId, q);
      if (!res.ok) throw new Error(res.mensaje);
      return res.datos;
    },
    { keepPreviousData: true },
  );

  const porCedula = new Map((data ?? []).map((p) => [p.cedula, p]));
  const itemsSeleccionados: ItemSeleccionado[] = seleccionadas.map((cedula) => {
    const persona = porCedula.get(cedula);
    return {
      id: cedula,
      etiqueta: nombres[cedula] ?? (persona ? nombreVisible(persona) : cedula),
    };
  });
  function nombreVisible(persona: ParticipanteProcesoDTO): string {
    return `${persona.cedula} · ${persona.nombres} ${persona.apellidos}`.trim();
  }

  function alternar(persona: ParticipanteProcesoDTO, marcada: boolean) {
    if (marcada) {
      setNombres((prev) => ({ ...prev, [persona.cedula]: nombreVisible(persona) }));
    }
    onCambiar(
      marcada
        ? [...new Set([...seleccionadas, persona.cedula])]
        : seleccionadas.filter((c) => c !== persona.cedula),
    );
  }

  function quitar(cedula: string) {
    onCambiar(seleccionadas.filter((c) => c !== cedula));
  }

  function marcarVisibles() {
    const disponibles = (data ?? []).filter((p) => !p.prorroga_vigente_hasta);
    setNombres((prev) => ({
      ...prev,
      ...Object.fromEntries(disponibles.map((p) => [p.cedula, nombreVisible(p)])),
    }));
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
          disabled={deshabilitado}
          aria-label="Buscar trabajador del proceso"
        />
      </div>

      <ListaSeleccionados
        items={itemsSeleccionados}
        onQuitar={quitar}
        onQuitarTodos={() => onCambiar([])}
        disabled={deshabilitado}
      />

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Solo trabajadores del proceso con ventana editable o vencida.
        </p>
        {(data?.length ?? 0) > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={marcarVisibles}
            disabled={deshabilitado}
          >
            <Check aria-hidden /> Marcar visibles
          </Button>
        ) : null}
      </div>

      <div className="max-h-56 overflow-y-auto rounded-lg border">
        {isLoading && !data ? (
          <div className="p-4">
            <VistaCargando mensaje="Cargando trabajadores…" onReintentar={() => mutate()} />
          </div>
        ) : null}
        {error ? (
          <div className="p-4">
            <VistaError mensaje="No se pudieron cargar los trabajadores." onReintentar={() => mutate()} />
          </div>
        ) : null}
        {data && data.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">
            {q ? "Ningún trabajador coincide con la búsqueda." : "El proceso no tiene trabajadores pendientes."}
          </p>
        ) : null}
        {data?.map((persona: ParticipanteProcesoDTO) => {
          const marcada = seleccionadas.includes(persona.cedula);
          const conProrroga = Boolean(persona.prorroga_vigente_hasta);
          const presentacion = PRESENTACION_ESTADO[persona.estado as keyof typeof PRESENTACION_ESTADO];
          return (
            <label
              key={persona.cedula}
              className={`flex items-start gap-2 border-b px-3 py-2 last:border-0 ${
                conProrroga || deshabilitado ? "cursor-default opacity-60" : "cursor-pointer hover:bg-muted/50"
              }`}
            >
              <Checkbox
                checked={marcada}
                disabled={conProrroga || deshabilitado}
                onCheckedChange={(valor) => alternar(persona, valor === true)}
                className="mt-0.5"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{persona.cedula}</span>
                  <span className="truncate text-sm">
                    {persona.nombres} {persona.apellidos}
                  </span>
                  {presentacion ? (
                    <StatusBadge texto={presentacion.texto} tono={presentacion.tono} />
                  ) : null}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {conProrroga
                    ? `Ya tiene prórroga vigente hasta ${formatearFecha(persona.prorroga_vigente_hasta)}`
                    : persona.ventana_fin
                      ? `Vence ${formatearFecha(persona.ventana_fin)}`
                      : "Sin ventana"}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
