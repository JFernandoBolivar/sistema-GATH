"use client";

/**
 * Componente de presentación pura: tendencia mensual de ingresos/egresos de
 * personal. Recibe los datos ya derivados por `buildTendenciaChartData`
 * (regla R3: ui/ no reimplementa lógica).
 */
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";

import { LeyendaGrafico } from "./graficos/leyenda-grafico";
import type { TendenciaLineDatum } from "./tendencia-chart-data";

interface TendenciaLineChartProps {
  data: TendenciaLineDatum[];
}

const CHART_CONFIG: ChartConfig = {
  Ingresos: { label: "Ingresos", color: "var(--chart-1)" },
  Egresos: { label: "Egresos", color: "var(--chart-2)" },
};

export function TendenciaLineChart({ data }: TendenciaLineChartProps) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <LeyendaGrafico
        etiqueta="Series de la tendencia"
        items={[
          { etiqueta: "Ingresos", color: "var(--chart-1)" },
          { etiqueta: "Egresos", color: "var(--chart-2)" },
        ]}
      />
      <ChartContainer config={CHART_CONFIG} className="h-56 w-full min-w-0 !aspect-auto sm:h-64">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="periodo"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            interval="preserveStartEnd"
            minTickGap={20}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={42}
            tickMargin={4}
          />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Line
            type="monotone"
            dataKey="Ingresos"
            stroke="var(--color-Ingresos)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="Egresos"
            stroke="var(--color-Egresos)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ChartContainer>
    </div>
  );
}
