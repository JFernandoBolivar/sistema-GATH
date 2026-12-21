import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AvatarPersona } from "./avatar-persona";

describe("AvatarPersona", () => {
  it("muestra las iniciales y carga la fotografía institucional cuando hay cédula", () => {
    const { container } = render(<AvatarPersona cedula="12345678" nombre="Ana María Pérez" />);

    expect(screen.getByText("AP")).toBeInTheDocument();
    const foto = container.querySelector("img");
    expect(foto).not.toBeNull();
    expect(foto).toHaveAttribute("src", "/api/v1/personal/12345678/foto/");
    expect(foto).toHaveAttribute("loading", "lazy");
  });

  it("mantiene las iniciales si no hay foto o la carga falla", () => {
    const { container } = render(<AvatarPersona cedula="12345678" nombre="José Bolívar Hurtado" />);
    const foto = container.querySelector("img");
    expect(foto).not.toBeNull();
    fireEvent.error(foto!);

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("JH")).toBeInTheDocument();
  });

  it("no intenta cargar foto sin cédula", () => {
    const { container } = render(<AvatarPersona cedula={null} nombre="María Rondón" />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("MR")).toBeInTheDocument();
  });
});
