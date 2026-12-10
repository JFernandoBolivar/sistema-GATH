import { PanelGraficosPage } from "@/modules/reportes/ui/graficos/panel-graficos-page";

/** Panel gráfico del personal activo (R10: wrapper delgado). */
export default function ReportesGraficosPage() {
  return <PanelGraficosPage condicion="activo" />;
}
