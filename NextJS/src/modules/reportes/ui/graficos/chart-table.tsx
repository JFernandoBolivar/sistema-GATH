"use client";

/** Alternativa textual de un gráfico: mismos datos, tabla accesible. */
export interface TablaGrafico {
  columnas: string[];
  filas: Array<Array<string | number>>;
}

export function ChartTable({ columnas, filas }: TablaGrafico) {
  if (filas.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Sin registros para los filtros aplicados.
      </p>
    );
  }

  return (
    <div className="max-h-[22rem] overflow-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Datos del gráfico</caption>
        <thead className="sticky top-0 bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            {columnas.map((columna, indice) => (
              <th
                key={columna}
                scope="col"
                className={`px-3 py-2 font-semibold ${indice > 0 ? "text-right" : ""}`}
              >
                {columna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, indiceFila) => (
            <tr key={`${fila[0]}-${indiceFila}`} className="border-t last:border-0 hover:bg-muted/40">
              {fila.map((celda, indice) => (
                <td
                  key={`${indice}-${celda}`}
                  className={`px-3 py-2 ${indice > 0 ? "text-right tabular-nums" : "font-medium"}`}
                >
                  {celda}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
