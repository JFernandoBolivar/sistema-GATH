import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { AvisoBloqueos } from "./aviso-bloqueos";

describe("AvisoBloqueos", () => {
  it("muestra el motivo y lleva a la pestaña que lo resuelve", () => {
    const onIrAPestana = vi.fn();
    render(
      <AvisoBloqueos
        bloqueos={[
          {
            accion: "Abrir hacia Presupuesto",
            causa: "El resultado del test psicofísico es obligatorio y todavía no está registrado.",
            pestana: "incorporacion",
            etiquetaPestana: "Incorporación",
          },
        ]}
        onIrAPestana={onIrAPestana}
      />,
    );

    expect(screen.getByText("Hay acciones bloqueadas")).toBeInTheDocument();
    expect(screen.getByText(/El resultado del test psicofísico/)).toBeInTheDocument();
    const boton = screen.getByRole("button", { name: /Ir a Incorporación/i });
    fireEvent.click(boton);
    expect(onIrAPestana).toHaveBeenCalledWith("incorporacion");
  });
});
