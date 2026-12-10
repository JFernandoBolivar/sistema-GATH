import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EmployeeInfoBanner } from "./employee-info-banner";

const empleado = { nombres: "Ana María", apellidos: "Pérez", cedula: "12345678" };

describe("EmployeeInfoBanner", () => {
  it("muestra la tarjeta de la persona seleccionada con sus datos extra", () => {
    render(
      <EmployeeInfoBanner
        employee={empleado}
        hasSearched
        isLoading={false}
        extraFields={[{ label: "Estado civil", value: "Soltera" }]}
      />,
    );

    expect(screen.getByText("Ana María Pérez")).toBeInTheDocument();
    expect(screen.getByText("12345678")).toBeInTheDocument();
    expect(screen.getByText("Soltera")).toBeInTheDocument();
  });

  it("ofrece «Cambiar» cuando se entrega la acción", async () => {
    const user = userEvent.setup();
    const onCambiar = vi.fn();
    render(<EmployeeInfoBanner employee={empleado} hasSearched isLoading={false} onCambiar={onCambiar} />);

    await user.click(screen.getByRole("button", { name: /Cambiar/i }));
    expect(onCambiar).toHaveBeenCalledOnce();
  });

  it("avisa cuando no se encontró la persona", () => {
    render(
      <EmployeeInfoBanner
        employee={null}
        hasSearched
        isLoading={false}
        errorMessage="Cédula no registrada"
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("No se encontró la persona");
    expect(screen.getByRole("alert")).toHaveTextContent("Cédula no registrada");
  });
});
