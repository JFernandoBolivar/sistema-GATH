"use client";

/**
 * Presentación pura: composición del conteo en dona. La leyenda se renderiza fuera del SVG
 * para que los textos largos no se solapen ni tapen el gráfico en pantallas pequeñas.
 */
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { formatearNumero, type ConteoDatum } from "./chart-data";
import { colorGrafico } from "./colores-graficos";
import { LeyendaGrafico } from "./leyenda-grafico";

export function GraficoDona({ data, altura = 300 }: { data: ConteoDatum[]; altura?: number }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className="w-full min-w-0" style={{ height: altura }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="total"
              nameKey="etiqueta"
              cx="50%"
              cy="50%"
              innerRadius="38%"
              outerRadius="72%"
              paddingAngle={1}
            >
              {data.map((item, index) => (
                <Cell key={item.etiqueta} fill={colorGrafico(index)} />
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
        etiqueta="Categorías del gráfico"
        formatearValor={formatearNumero}
        items={data.map((item, index) => ({
          etiqueta: item.etiqueta,
          valor: item.total,
          color: colorGrafico(index),
        }))}
      />
    </div>
  );
}
