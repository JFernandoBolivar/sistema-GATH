import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EmployeeSearchForm } from "./employee-search-form";

describe("EmployeeSearchForm", () => {
  it("solo admite dígitos y envía la cédula con Enter", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<EmployeeSearchForm onSearch={onSearch} titulo="Buscar trabajador" />);

    const campo = screen.getByLabelText("Buscar trabajador");
    await user.type(campo, "V-12a345.678!");
    expect(campo).toHaveValue("12345678");

    await user.keyboard("{Enter}");
    expect(onSearch).toHaveBeenCalledWith("12345678");
  });

  it("deshabilita la acción mientras no hay cédula y anuncia la búsqueda", () => {
    const { rerender } = render(<EmployeeSearchForm onSearch={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Buscar/i })).toBeDisabled();

    rerender(<EmployeeSearchForm onSearch={vi.fn()} cargando />);
    expect(screen.getByRole("button", { name: /Buscando/i })).toBeDisabled();
  });

  it("muestra el error junto al campo y lo asocia", () => {
    render(<EmployeeSearchForm onSearch={vi.fn()} error="Trabajador no encontrado" />);

    const alerta = screen.getByRole("alert");
    expect(alerta).toHaveTextContent("Trabajador no encontrado");
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("textbox").getAttribute("aria-describedby")).toContain(alerta.id);
  });

  it("en modo compacto no envuelve el bloque en una tarjeta", () => {
    const { container } = render(<EmployeeSearchForm onSearch={vi.fn()} compacto />);
    expect(container.querySelector("section")).toBeNull();
    expect(screen.getByRole("search")).toBeInTheDocument();
  });
});
