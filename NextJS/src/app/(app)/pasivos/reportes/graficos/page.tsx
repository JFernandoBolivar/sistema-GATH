import { PanelGraficosPage } from "@/modules/reportes/ui/graficos/panel-graficos-page";

/** Panel gráfico del personal pasivo (R10: wrapper delgado). */
export default function PasivosReportesGraficosPage() {
  return <PanelGraficosPage condicion="pasivo" />;
}
