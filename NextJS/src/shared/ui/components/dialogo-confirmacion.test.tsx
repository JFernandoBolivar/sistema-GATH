import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DialogoConfirmacion } from "./dialogo-confirmacion";

describe("<DialogoConfirmacion />", () => {
  it("muestra el error dentro del diálogo y no cierra al confirmar si falla", async () => {
    const onConfirmar = vi.fn();
    const onCancelar = vi.fn();
    render(
      <DialogoConfirmacion
        abierto
        titulo="Reservar puesto"
        descripcion="Se reservará la plaza seleccionada."
        etiquetaConfirmar="Reservar"
        error="No fue posible reservar la plaza."
        onConfirmar={onConfirmar}
        onCancelar={onCancelar}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("No fue posible reservar la plaza.");
    await userEvent.click(screen.getByRole("button", { name: "Reservar" }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
  });

  it("deshabilita las acciones mientras está pendiente", () => {
    render(
      <DialogoConfirmacion
        abierto
        titulo="Abrir período"
        pendiente
        onConfirmar={vi.fn()}
        onCancelar={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Confirmar/ })).toBeDisabled();
  });
});
