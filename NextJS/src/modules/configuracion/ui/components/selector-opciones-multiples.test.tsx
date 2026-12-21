import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { SelectorOpcionesMultiples } from "./selector-opciones-multiples";

const OPCIONES = [
  { valor: "12", etiqueta: "12 meses" },
  { valor: "6", etiqueta: "6 meses" },
  { valor: "3", etiqueta: "3 meses" },
];

describe("SelectorOpcionesMultiples", () => {
  it("resume la selección en la página y permite cambiarla desde un diálogo", () => {
    const onChange = vi.fn();
    render(
      <SelectorOpcionesMultiples
        opciones={OPCIONES}
        valor="12,3"
        onChange={onChange}
        ariaLabel="Meses de aviso"
      />,
    );

    const disparador = screen.getByRole("button", { name: /Elegir opciones/ });
    expect(disparador).toHaveAttribute("aria-haspopup", "dialog");
    expect(disparador).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("2 de 3 seleccionadas")).toBeInTheDocument();
    expect(screen.getByText("12 meses, 3 meses")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /6 meses/ })).toBeNull();

    fireEvent.click(disparador);
    const dialogo = screen.getByRole("dialog");
    expect(within(dialogo).getByRole("heading", { name: "Meses de aviso" })).toBeInTheDocument();
    expect(disparador).toHaveAttribute("aria-expanded", "true");

    const opcion12 = within(dialogo).getByRole("button", { name: "12 meses" });
    const opcion6 = within(dialogo).getByRole("button", { name: "6 meses" });
    expect(opcion12).toHaveAttribute("data-state", "on");
    expect(opcion6).toHaveAttribute("data-state", "off");

    fireEvent.click(opcion6);
    fireEvent.click(within(dialogo).getByRole("button", { name: "Aplicar selección" }));

    expect(onChange).toHaveBeenCalledWith("12,6,3");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("quita una opción sin tocar las demás", () => {
    const onChange = vi.fn();
    render(<SelectorOpcionesMultiples opciones={OPCIONES} valor="12,6,3" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /Elegir opciones/ }));
    const dialogo = screen.getByRole("dialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: "12 meses" }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Aplicar selección" }));

    expect(onChange).toHaveBeenCalledWith("6,3");
  });

  it("cancelar descarta los cambios del borrador", () => {
    const onChange = vi.fn();
    render(
      <SelectorOpcionesMultiples
        opciones={OPCIONES}
        valor="12,3"
        onChange={onChange}
        ariaLabel="Meses de aviso"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Elegir opciones/ }));
    let dialogo = screen.getByRole("dialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: "6 meses" }));
    fireEvent.click(within(dialogo).getByRole("button", { name: "Cancelar" }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("12 meses, 3 meses")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Elegir opciones/ }));
    dialogo = screen.getByRole("dialog");
    expect(within(dialogo).getByRole("button", { name: "6 meses" })).toHaveAttribute(
      "data-state",
      "off",
    );
  });

  it("impide aplicar una selección vacía", () => {
    const onChange = vi.fn();
    render(<SelectorOpcionesMultiples opciones={OPCIONES} valor="12,6,3" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /Elegir opciones/ }));
    const dialogo = screen.getByRole("dialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Quitar todas" }));

    expect(within(dialogo).getByRole("status").textContent).toContain("Seleccione al menos una");
    expect(within(dialogo).getByRole("button", { name: "Aplicar selección" })).toBeDisabled();
    fireEvent.click(within(dialogo).getByRole("button", { name: "Aplicar selección" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("no permite escribir valores libres", () => {
    render(<SelectorOpcionesMultiples opciones={OPCIONES} valor="12" onChange={vi.fn()} />);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("no abre el diálogo cuando está deshabilitado", () => {
    render(
      <SelectorOpcionesMultiples opciones={OPCIONES} valor="12" onChange={vi.fn()} disabled />,
    );
    const disparador = screen.getByRole("button", { name: /Elegir opciones/ });
    expect(disparador).toBeDisabled();
    fireEvent.click(disparador);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
