"use client";

/**
 * Componente de presentación pura: distribución de personal activo por tipo
 * de nómina. La leyenda va fuera del gráfico para evitar solapamientos en móvil.
 */
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { formatearNumero } from "./graficos/chart-data";
import { colorGrafico } from "./graficos/colores-graficos";
import { LeyendaGrafico } from "./graficos/leyenda-grafico";
import type { DistribucionNominaDatum } from "./distribucion-nomina-chart-data";

interface DistribucionNominaPieChartProps {
  data: DistribucionNominaDatum[];
}

export function DistribucionNominaPieChart({ data }: DistribucionNominaPieChartProps) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="h-[260px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius="36%"
              outerRadius="68%"
              paddingAngle={1}
              dataKey="value"
              nameKey="name"
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={colorGrafico(index)} />
              ))}
            </Pie>
            <Tooltip
              formatter={(valor) => formatearNumero(Number(valor))}
              contentStyle={{
                backgroundColor: "var(--card)",
                border: "1px solid var(--border)",
              }}
              labelStyle={{ color: "var(--foreground)" }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <LeyendaGrafico
        etiqueta="Tipos de nómina"
        formatearValor={formatearNumero}
        items={data.map((entry, index) => ({
          etiqueta: entry.name,
          valor: entry.value,
          color: colorGrafico(index),
        }))}
      />
    </div>
  );
}
