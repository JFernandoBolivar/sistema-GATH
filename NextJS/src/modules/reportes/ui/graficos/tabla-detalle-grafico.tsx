"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import { formatearNumero, formatearPorcentaje, type ConteoDatum } from "./chart-data";

export function TablaDetalleGrafico({
  datos,
  etiquetaDimension,
  totalPersonas,
}: {
  datos: ConteoDatum[];
  etiquetaDimension: string;
  /** Denominador del porcentaje (personas que cumplen los filtros). */
  totalPersonas?: number;
}) {
  const total =
    totalPersonas !== undefined
      ? totalPersonas
      : datos.reduce((acumulado, item) => acumulado + item.total, 0);

  return (
    <div className="max-h-[520px] overflow-auto rounded-md border border-border/60">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{etiquetaDimension}</TableHead>
            <TableHead className="w-32 text-right">Personas</TableHead>
            <TableHead className="w-28 text-right">% del total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {datos.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                Sin datos para los filtros seleccionados.
              </TableCell>
            </TableRow>
          ) : (
            datos.map((item) => (
              <TableRow key={item.etiqueta}>
                <TableCell className="max-w-[28rem] truncate" title={item.etiqueta}>
                  {item.etiqueta}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(item.total)}
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {formatearPorcentaje(item.porcentaje)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      {datos.length > 0 ? (
        <div className="flex items-center justify-between border-t border-border/60 bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          <span>{datos.length} categorías</span>
          <span className="font-medium text-foreground">{formatearNumero(total)} personas</span>
        </div>
      ) : null}
    </div>
  );
}
