"use client";

/**
 * Presentación pura: composición del conteo en dona. Se usa para dimensiones
 * de baja cardinalidad (sexo, nómina, estatus, etc.).
 */
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { formatearNumero, type ConteoDatum } from "./chart-data";

const COLORES = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#0ea5e9",
  "#a855f7",
  "#64748b",
];

export function GraficoDona({
  data,
  altura = 320,
}: {
  data: ConteoDatum[];
  altura?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <PieChart>
        <Pie
          data={data}
          dataKey="total"
          nameKey="etiqueta"
          cx="50%"
          cy="50%"
          innerRadius={58}
          outerRadius={105}
          paddingAngle={1}
        >
          {data.map((item, index) => (
            <Cell key={item.etiqueta} fill={COLORES[index % COLORES.length]} />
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
        <Legend
          wrapperStyle={{ fontSize: 12 }}
          formatter={(valor) => String(valor)}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
