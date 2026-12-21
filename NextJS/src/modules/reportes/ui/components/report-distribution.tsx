"use client";

import { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card } from "@/components/ui/card";
import { formatearNumero } from "../graficos/chart-data";
import { colorGrafico } from "../graficos/colores-graficos";
import { LeyendaGrafico } from "../graficos/leyenda-grafico";
import { getReportTypeNomina } from "../services/reportes-catalogos";

export function ReportDistribution() {
  const [distributionData, setDistributionData] = useState<
    {
      name: string;
      value: number;
    }[]
  >([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const reportData = await getReportTypeNomina();
        if (reportData.data && reportData.data.length > 0) {
          const transformedData = reportData.data.map((item) => ({
            name: item.tiponominaid__nomina,
            value: item.count,
          }));
          setDistributionData(transformedData);
        }
      } catch {
        // Sin datos disponibles: la tarjeta queda vacía y no rompe el reporte.
      }
    };
    loadData();
  }, []);

  return (
    <Card className="bg-card p-6">
      <h2 className="mb-4 text-lg font-semibold text-foreground">Distribución por Departamento</h2>
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div className="h-[250px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={distributionData}
                cx="50%"
                cy="50%"
                innerRadius="36%"
                outerRadius="68%"
                paddingAngle={1}
                dataKey="value"
                nameKey="name"
              >
                {distributionData.map((entry, index) => (
                  <Cell key={`cell-${entry.name}-${index}`} fill={colorGrafico(index)} />
                ))}
              </Pie>
              <Tooltip
                formatter={(valor) => formatearNumero(Number(valor))}
                contentStyle={{
                  backgroundColor: "var(--card, #fff)",
                  border: "1px solid var(--border, #ccc)",
                }}
                labelStyle={{ color: "var(--foreground, #000)" }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <LeyendaGrafico
          etiqueta="Distribución por tipo de nómina"
          formatearValor={formatearNumero}
          items={distributionData.map((entry, index) => ({
            etiqueta: entry.name,
            valor: entry.value,
            color: colorGrafico(index),
          }))}
        />
      </div>
    </Card>
  );
}

export default ReportDistribution;
