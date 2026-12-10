"use client";

import { BarChart3, PieChart } from "lucide-react";

import {
  DIMENSIONES_REPORTE,
  ETIQUETAS_GRUPO,
  type ClaveDimension,
  type TipoGrafico,
} from "../../application/catalogos/dimensiones-reporte";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Combobox, type ComboboxGrupo } from "@/shared/ui/components/combobox";
import { Field } from "@/shared/ui/components/field";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

const OPCIONES_TOP = [
  { valor: "10", etiqueta: "Top 10" },
  { valor: "15", etiqueta: "Top 15" },
  { valor: "25", etiqueta: "Top 25" },
  { valor: "0", etiqueta: "Todas las categorías" },
];

/** Ordena las dimensiones por grupo para que el selector sea predecible. */
const DIMENSIONES_ORDENADAS = [...DIMENSIONES_REPORTE].sort((a, b) => {
  const grupo = a.grupo.localeCompare(b.grupo, "es");
  return grupo !== 0 ? grupo : a.etiqueta.localeCompare(b.etiqueta, "es");
});

/** Opciones agrupadas por área para el buscador de dimensiones. */
const GRUPOS_DIMENSIONES: ComboboxGrupo[] = Object.entries(ETIQUETAS_GRUPO)
  .map(([grupo, etiqueta]) => ({
    etiqueta,
    opciones: DIMENSIONES_ORDENADAS.filter((dimension) => dimension.grupo === grupo).map(
      (dimension) => ({ value: dimension.clave, label: dimension.etiqueta }),
    ),
  }))
  .filter((grupo) => grupo.opciones.length > 0);

export function ConstructorGrafico({
  dimension,
  tipoGrafico,
  top,
  onDimensionChange,
  onTipoGraficoChange,
  onTopChange,
}: {
  dimension: ClaveDimension;
  tipoGrafico: TipoGrafico;
  top: number;
  onDimensionChange: (dimension: ClaveDimension) => void;
  onTipoGraficoChange: (tipo: TipoGrafico) => void;
  onTopChange: (top: number) => void;
}) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Constructor del gráfico</CardTitle>
        <CardDescription>
          Elija qué comparar y cómo mostrarlo. Los filtros de arriba se aplican a todos los gráficos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field>
            <Label htmlFor="dimension-grafico">Ver por</Label>
            <Combobox
              id="dimension-grafico"
              options={[]}
              grupos={GRUPOS_DIMENSIONES}
              value={dimension}
              onChange={(valor) => onDimensionChange(valor as ClaveDimension)}
              placeholder="Seleccione una dimensión"
              searchPlaceholder="Buscar dimensión…"
              emptyText="No hay dimensiones con ese texto."
            />
          </Field>

          <Field>
            <Label htmlFor="tipo-grafico">Tipo de gráfico</Label>
            <Select
              value={tipoGrafico}
              onValueChange={(valor) => onTipoGraficoChange(valor as TipoGrafico)}
            >
              <SelectTrigger id="tipo-grafico" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="barra">
                  <span className="flex items-center gap-2">
                    <BarChart3 className="size-4" aria-hidden="true" /> Barras
                  </span>
                </SelectItem>
                <SelectItem value="dona">
                  <span className="flex items-center gap-2">
                    <PieChart className="size-4" aria-hidden="true" /> Dona
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <Label htmlFor="top-grafico">Categorías visibles</Label>
            <Select value={String(top)} onValueChange={(valor) => onTopChange(Number(valor))}>
              <SelectTrigger id="top-grafico" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OPCIONES_TOP.map((opcion) => (
                  <SelectItem key={opcion.valor} value={opcion.valor}>
                    {opcion.etiqueta}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </CardContent>
    </Card>
  );
}
