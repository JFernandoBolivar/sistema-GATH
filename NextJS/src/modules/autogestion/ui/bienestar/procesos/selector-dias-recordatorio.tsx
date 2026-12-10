"use client";

import { useId, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";

const DIAS_SUGERIDOS = [1, 3, 7, 15];
const MAX_DIAS = 365;

function describirDia(dia: number): string {
  return dia === 1 ? "1 día antes" : `${dia} días antes`;
}

/** Días de recordatorio antes del cierre: opciones sugeridas y un campo para agregar otro día. */
export function SelectorDiasRecordatorio({
  valor,
  onCambiar,
}: {
  valor: readonly number[];
  onCambiar: (dias: number[]) => void;
}) {
  const base = useId();
  const [otro, setOtro] = useState("");
  const [error, setError] = useState<string | null>(null);
  const opciones = [...new Set([...DIAS_SUGERIDOS, ...valor])].sort((a, b) => b - a);

  function alternar(dia: number, marcado: boolean) {
    onCambiar(marcado ? [...valor, dia] : valor.filter((d) => d !== dia));
  }

  function agregarOtro() {
    const numero = Number(otro);
    if (!/^\d+$/.test(otro.trim()) || numero < 1 || numero > MAX_DIAS) {
      setError(`Ingrese un número de días entre 1 y ${MAX_DIAS}.`);
      return;
    }
    setError(null);
    setOtro("");
    onCambiar([...valor, numero]);
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-base font-medium">Recordatorios antes del cierre</legend>
      <p className="text-sm text-muted-foreground">
        Se avisa por el sistema y, si está activado, por correo a quien aún no haya enviado su
        actualización. Si no marca ninguno, no se envían recordatorios.
      </p>
      <div className="flex flex-wrap gap-2">
        {opciones.map((dia) => {
          const marcado = valor.includes(dia);
          return (
            <Toggle
              key={dia}
              variant="outline"
              pressed={marcado}
              onPressedChange={(presionado) => alternar(dia, presionado)}
              className="min-h-11 px-3 text-base data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {marcado ? <Check aria-hidden /> : null}
              {describirDia(dia)}
            </Toggle>
          );
        })}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${base}-otro`} className="text-sm font-medium">
          Agregar otro día
        </label>
        <div className="flex gap-2">
          <Input
            id={`${base}-otro`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_DIAS}
            value={otro}
            onChange={(e) => setOtro(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                agregarOtro();
              }
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${base}-error` : undefined}
            className="max-w-32"
            placeholder="Días"
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={agregarOtro}
            disabled={!otro.trim()}
          >
            <Plus aria-hidden /> Agregar
          </Button>
        </div>
        {error ? (
          <p id={`${base}-error`} role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
