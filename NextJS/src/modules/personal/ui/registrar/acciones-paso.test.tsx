import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AccionesPaso } from "./acciones-paso";

describe("AccionesPaso", () => {
  it("muestra Atrás, Guardar y Siguiente", async () => {
    const usuario = userEvent.setup();
    const atras = vi.fn();
    const guardar = vi.fn();
    render(<AccionesPaso onAtras={atras} onGuardar={guardar} />);

    expect(screen.getByRole("button", { name: /atrás/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /guardar borrador/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^siguiente$/i })).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: /atrás/i }));
    await usuario.click(screen.getByRole("button", { name: /guardar borrador/i }));
    expect(atras).toHaveBeenCalledOnce();
    expect(guardar).toHaveBeenCalledOnce();
  });

  it("en el primer paso muestra Cancelar y en el último Finalizar registro", () => {
    render(<AccionesPaso onCancelar={vi.fn()} esUltimo />);
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /finalizar registro/i })).toBeInTheDocument();
  });

  it("expone el estado de guardado y el error", () => {
    const { rerender } = render(
      <AccionesPaso onGuardar={vi.fn()} guardadoEn={new Date("2026-12-08T10:30:00")} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/guardado a las/i);

    rerender(<AccionesPaso onGuardar={vi.fn()} errorGuardado="No se pudo guardar." />);
    expect(screen.getByRole("status")).toHaveTextContent("No se pudo guardar.");
  });

  it("deshabilita Guardar borrador cuando no hay cambios", () => {
    render(<AccionesPaso onGuardar={vi.fn()} puedeGuardar={false} />);
    expect(screen.getByRole("button", { name: /guardar borrador/i })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(/sin cambios por guardar/i);
  });
});
