/** Paleta institucional CONATEL para gráficos (azules, dorado, rojo y apoyos neutros). */
export const COLORES_GRAFICO = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#5b9bdd",
  "#d99a00",
  "#94a3b8",
] as const;

export function colorGrafico(indice: number): string {
  return COLORES_GRAFICO[indice % COLORES_GRAFICO.length];
}
