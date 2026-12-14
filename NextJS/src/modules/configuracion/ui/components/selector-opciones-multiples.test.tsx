import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { SelectorOpcionesMultiples } from "./selector-opciones-multiples";

const OPCIONES = [
  { valor: "12", etiqueta: "12 meses" },
  { valor: "6", etiqueta: "6 meses" },
  { valor: "3", etiqueta: "3 meses" },
];

describe("SelectorOpcionesMultiples", () => {
  it("marca las opciones guardadas y devuelve las seleccionadas en orden", () => {
    const onChange = vi.fn();
    render(
      <SelectorOpcionesMultiples
        opciones={OPCIONES}
        valor="12,3"
        onChange={onChange}
        ariaLabel="Meses de aviso"
      />,
    );

    expect(screen.getByRole("button", { name: /12 meses/ })).toHaveAttribute("data-state", "on");
    expect(screen.getByRole("button", { name: /6 meses/ })).toHaveAttribute("data-state", "off");

    fireEvent.click(screen.getByRole("button", { name: /6 meses/ }));
    expect(onChange).toHaveBeenCalledWith("12,6,3");
  });

  it("quita una opción sin tocar las demás", () => {
    const onChange = vi.fn();
    render(
      <SelectorOpcionesMultiples opciones={OPCIONES} valor="12,6,3" onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /12 meses/ }));
    expect(onChange).toHaveBeenCalledWith("6,3");
  });

  it("no permite escribir valores libres", () => {
    render(<SelectorOpcionesMultiples opciones={OPCIONES} valor="12" onChange={vi.fn()} />);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
