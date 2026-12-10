import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/shared/ui/components/card";

export function KpiReporte({
  titulo,
  valor,
  detalle,
  icono: Icono,
}: {
  titulo: string;
  valor: string;
  detalle?: string;
  icono: LucideIcon;
}) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="flex items-start gap-3 p-4">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/10 text-primary"
          aria-hidden="true"
        >
          <Icono className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {titulo}
          </p>
          <p className="truncate text-2xl font-semibold tabular-nums text-foreground">{valor}</p>
          {detalle ? (
            <p className="truncate text-xs text-muted-foreground" title={detalle}>
              {detalle}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
