import CoberturaProcesoPage from "@/modules/autogestion/ui/bienestar/procesos/cobertura-proceso-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="h-full">
      <CoberturaProcesoPage procesoId={id} />
    </div>
  );
}
