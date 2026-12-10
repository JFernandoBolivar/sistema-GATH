import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProgresoPasosPasivo } from "./progreso-pasos-pasivo";

describe("ProgresoPasosPasivo", () => {
  it("marca el paso de pensión como actual y calcula el avance", () => {
    render(<ProgresoPasosPasivo actual={0} />);

    expect(screen.getByText("Pensión")).toBeInTheDocument();
    expect(screen.getByLabelText("Progreso del registro: 13%")).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent("Pensión");
  });

  it("avanza el porcentaje y el paso actual", () => {
    render(<ProgresoPasosPasivo actual={3} />);

    expect(screen.getByLabelText("Progreso del registro: 50%")).toBeInTheDocument();
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent("Cursos");
  });
});
