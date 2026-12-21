"use client";

/**
 * Presentación pura: barras horizontales del conteo por dimensión. Recibe los
 * datos ya derivados por `construirDatosGrafico` (regla R3).
 */
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { useMediaQuery } from "@/shared/hooks/use-media-query";

import { alturaBarras, formatearNumero, truncarEtiqueta, type ConteoDatum } from "./chart-data";

const CHART_CONFIG: ChartConfig = {
  total: { label: "Personas", color: "var(--chart-1)" },
};

export function GraficoBarras({ data }: { data: ConteoDatum[] }) {
  const esMovil = useMediaQuery("(max-width: 639px)");
  const anchoEtiquetas = esMovil ? 104 : 150;
  const maxCaracteres = esMovil ? 14 : 22;

  return (
    <ChartContainer
      config={CHART_CONFIG}
      className="w-full min-w-0 !aspect-auto"
      style={{ height: alturaBarras(data.length) }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 8, right: esMovil ? 12 : 20, bottom: 8, left: 0 }}
      >
        <CartesianGrid horizontal={false} />
        <XAxis
          type="number"
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          tickFormatter={(valor) => formatearNumero(Number(valor))}
        />
        <YAxis
          type="category"
          dataKey="etiqueta"
          width={anchoEtiquetas}
          tickLine={false}
          axisLine={false}
          tickFormatter={(valor) => truncarEtiqueta(String(valor), maxCaracteres)}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="total" fill="var(--color-total)" radius={[0, 6, 6, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
