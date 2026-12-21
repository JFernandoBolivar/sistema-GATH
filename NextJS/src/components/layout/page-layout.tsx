import type { ReactNode } from "react";

import { PageHeader } from "@/shared/ui/components/page-header";
import { ScrollArea } from "@/shared/ui/components/scroll-area";

/**
 * Contenedor único de pantalla: cabecera con un solo `<h1>`, descripción corta,
 * acción principal y contenido desplazable. No anida `<main>` ni otro `<h1>`.
 */
export default function PageLayout({
  children,
  title,
  description,
  accion,
  migas,
}: Readonly<{
  children: React.ReactNode;
  title?: string;
  description?: string;
  /** Acción primaria de la pantalla, alineada a la derecha del título. */
  accion?: ReactNode;
  /** Migas o enlace «Volver» sobre el título. */
  migas?: ReactNode;
}>) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-muted/30">
      <ScrollArea className="min-h-0 min-w-0 flex-1">
        <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 sm:p-6">
          {migas ? <div className="text-sm text-muted-foreground">{migas}</div> : null}
          {title ? <PageHeader titulo={title} descripcion={description} accion={accion} /> : null}
          {children}
        </div>
      </ScrollArea>
    </div>
  );
}
