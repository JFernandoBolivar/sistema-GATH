import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ChartCard } from "./chart-card";

const tabla = {
  columnas: ["Categoría", "Personas", "%"],
  filas: [
    ["NIVEL DE APOYO", 386, "44.6%"],
    ["NIVEL SUSTANTIVO", 362, "41.8%"],
  ],
};

describe("ChartCard", () => {
  it("alterna entre gráfico y tabla con los mismos datos", async () => {
    const user = userEvent.setup();
    render(
      <ChartCard
        titulo="Distribución por dependencia"
        ariaLabel="Distribución"
        tabla={tabla}
        onPdf={vi.fn()}
      >
        <div data-testid="grafico" />
      </ChartCard>,
    );

    expect(screen.getByTestId("grafico")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Ver como tabla/i }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("NIVEL DE APOYO")).toBeInTheDocument();
    expect(screen.queryByTestId("grafico")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Ver gráfico/i }));
    expect(screen.getByTestId("grafico")).toBeInTheDocument();
  });

  it("descarga solo su PDF", async () => {
    const user = userEvent.setup();
    const onPdf = vi.fn().mockResolvedValue(undefined);
    render(
      <ChartCard titulo="Sexo" ariaLabel="Sexo" tabla={tabla} onPdf={onPdf}>
        <div />
      </ChartCard>,
    );

    await user.click(screen.getByRole("button", { name: /Descargar PDF: Sexo/i }));
    expect(onPdf).toHaveBeenCalledOnce();
  });

  it("no ofrece tabla ni PDF si no hay datos", () => {
    render(
      <ChartCard titulo="Sin datos" ariaLabel="Sin datos" tabla={tabla} onPdf={vi.fn()} vacio>
        <div />
      </ChartCard>,
    );

    expect(screen.queryByRole("button", { name: /Ver como tabla/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /PDF/i })).not.toBeInTheDocument();
    expect(screen.getByText("Sin datos para los filtros seleccionados.")).toBeInTheDocument();
  });
});
