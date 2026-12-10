"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/shared/ui/components/skeleton";

const CargandoGrafico = () => <Skeleton className="h-[300px] w-full rounded-lg" />;

// Recharts no entra en el bundle inicial: cada gráfico se carga bajo demanda.
export const GraficoBarrasLazy = dynamic(
  () => import("./grafico-barras").then((modulo) => ({ default: modulo.GraficoBarras })),
  { ssr: false, loading: CargandoGrafico },
);

export const GraficoDonaLazy = dynamic(
  () => import("./grafico-dona").then((modulo) => ({ default: modulo.GraficoDona })),
  { ssr: false, loading: CargandoGrafico },
);
