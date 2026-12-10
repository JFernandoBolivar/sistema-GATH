import { PeriodoDetalleView } from "@/modules/captacion/ui/views/periodo-detalle-view";

export const metadata = {
  title: "Período de captación | Captación",
  description: "Cargos, requisitos y documentos de una convocatoria.",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function Page({ params }: PageProps) {
  const { id } = await params;
  return <PeriodoDetalleView periodoId={id} />;
}
