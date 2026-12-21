"use client";

/** Leyenda propia (fuera del SVG) que envuelve textos largos y no tapa el gráfico en pantallas pequeñas. */
export interface LeyendaItem {
  etiqueta: string;
  valor?: string | number;
  color: string;
}

export function LeyendaGrafico({
  items,
  etiqueta = "Leyenda del gráfico",
  formatearValor,
}: {
  items: readonly LeyendaItem[];
  etiqueta?: string;
  formatearValor?: (valor: number) => string;
}) {
  if (items.length === 0) return null;
  return (
    <ul
      aria-label={etiqueta}
      className="grid w-full min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-x-4 gap-y-1.5"
    >
      {items.map((item, indice) => (
        <li key={`${item.etiqueta}-${indice}`} className="flex min-w-0 items-start gap-2 text-xs">
          <span
            className="mt-1 size-2.5 shrink-0 rounded-full ring-1 ring-black/5"
            style={{ backgroundColor: item.color }}
            aria-hidden
          />
          <span
            className="min-w-0 flex-1 break-words leading-snug text-foreground/85"
            title={item.etiqueta}
          >
            {item.etiqueta}
          </span>
          {item.valor !== undefined ? (
            <span className="shrink-0 font-semibold tabular-nums text-foreground/80">
              {typeof item.valor === "number" && formatearValor
                ? formatearValor(item.valor)
                : item.valor}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
