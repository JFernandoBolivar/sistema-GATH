import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function PageLayout({
  children,
  title,
  description,
  accion,
}: Readonly<{
  children: React.ReactNode;
  title?: string;
  description?: string;
  /** Acción primaria de la pantalla, alineada a la derecha del título. */
  accion?: ReactNode;
}>) {
  return (
    <Card className="flex h-full min-w-0 border-none rounded-none">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <main className="min-h-0 min-w-0 flex-1 bg-muted/30">
          <ScrollArea className="h-full [&>[data-slot=scroll-area-viewport]>div]:!block">
            <div className="p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
                  {description ? (
                    <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground sm:text-base">{description}</p>
                  ) : null}
                </div>
                {accion ? <div className="shrink-0">{accion}</div> : null}
              </div>
              {children}
            </div>
          </ScrollArea>
        </main>
      </div>
    </Card>
  );
}
