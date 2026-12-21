import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SelectorPersonaCedula } from "./selector-persona-cedula";

const propsBase = {
  titulo: "Trabajador a asignar código",
  ayuda: "Escriba la cédula del trabajador.",
  etiquetaSeleccionado: "Trabajador seleccionado",
  onBuscar: vi.fn(),
  onCambiar: vi.fn(),
};

describe("SelectorPersonaCedula", () => {
  it("en estado vacío acepta solo dígitos, limita la cédula y busca con Enter", async () => {
    const user = userEvent.setup();
    const onBuscar = vi.fn();
    render(
      <SelectorPersonaCedula
        {...propsBase}
        persona={null}
        buscando={false}
        error={null}
        onBuscar={onBuscar}
      />,
    );

    const campo = screen.getByLabelText("Trabajador a asignar código");
    const boton = screen.getByRole("button", { name: "Buscar" });
    expect(boton).toBeDisabled();

    await user.type(campo, "V-12a345.678901234");
    expect(campo).toHaveValue("1234567890");
    expect(boton).toBeEnabled();

    await user.keyboard("{Enter}");
    expect(onBuscar).toHaveBeenCalledWith("1234567890");
  });

  it("muestra el estado de carga y el error inline asociado al campo", () => {
    const { rerender } = render(
      <SelectorPersonaCedula {...propsBase} persona={null} buscando error={null} />,
    );
    expect(screen.getByRole("button", { name: /Buscando/ })).toBeDisabled();
    expect(screen.getByLabelText(propsBase.titulo)).toBeDisabled();

    rerender(
      <SelectorPersonaCedula
        {...propsBase}
        persona={null}
        buscando={false}
        error="No se encontró el trabajador"
      />,
    );
    const alerta = screen.getByRole("alert");
    expect(alerta).toHaveTextContent("No se encontró el trabajador");
    expect(screen.getByLabelText(propsBase.titulo)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(propsBase.titulo).getAttribute("aria-describedby")).toContain(
      alerta.id,
    );
  });

  it("al seleccionar reemplaza el buscador por la tarjeta de la persona y permite cambiar", async () => {
    const user = userEvent.setup();
    const onCambiar = vi.fn();
    render(
      <SelectorPersonaCedula
        {...propsBase}
        persona={{
          nombreCompleto: "Ana María Pérez",
          cedula: "12345678",
          tipo: "ACTIVO",
          extraFields: [{ label: "Estado Civil", value: "Soltera" }],
        }}
        buscando={false}
        error={null}
        onCambiar={onCambiar}
      />,
    );

    expect(screen.queryByRole("search")).toBeNull();
    expect(screen.queryByLabelText(propsBase.titulo)).toBeNull();
    expect(screen.getByText("Ana María Pérez")).toBeInTheDocument();
    expect(screen.getByText("12345678")).toBeInTheDocument();
    expect(screen.getByText("AP")).toBeInTheDocument();
    expect(screen.getByText("ACTIVO")).toBeInTheDocument();
    expect(screen.getByText(/Estado Civil:/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Cambiar/ }));
    expect(onCambiar).toHaveBeenCalledOnce();
  });

  it("al volver al estado sin selección el formulario nace vacío", () => {
    const { rerender } = render(
      <SelectorPersonaCedula
        {...propsBase}
        persona={{ nombreCompleto: "Ana Pérez", cedula: "999" }}
        buscando={false}
        error={null}
      />,
    );
    rerender(<SelectorPersonaCedula {...propsBase} persona={null} buscando={false} error={null} />);
    expect(screen.getByLabelText(propsBase.titulo)).toHaveValue("");
  });
});
