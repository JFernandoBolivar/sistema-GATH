import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FiltrosAdicionales, type GrupoAdicionalId } from "./filtros-adicionales";

function renderizar(overrides: Partial<React.ComponentProps<typeof FiltrosAdicionales>> = {}) {
  const props: React.ComponentProps<typeof FiltrosAdicionales> = {
    abierto: false,
    onAlternar: vi.fn(),
    filtros: {},
    grupoActivo: "edad",
    onCambiarGrupo: vi.fn(),
    children: <div>Campos del grupo</div>,
    ...overrides,
  };
  return { ...render(<FiltrosAdicionales {...props} />), props };
}

describe("FiltrosAdicionales", () => {
  it("se presenta como un botón claro para mostrar u ocultar los filtros", () => {
    const { props, rerender } = renderizar();
    const boton = screen.getByRole("button", { name: /Más filtros/ });
    expect(boton.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Opcionales")).toBeDefined();
    expect(screen.getByText("Mostrar")).toBeDefined();
    expect(screen.queryByRole("tablist")).toBeNull();

    fireEvent.click(boton);
    expect(props.onAlternar).toHaveBeenCalledTimes(1);

    rerender(
      <FiltrosAdicionales
        abierto
        onAlternar={props.onAlternar}
        filtros={props.filtros}
        grupoActivo="edad"
        onCambiarGrupo={props.onCambiarGrupo}
      >
        {props.children}
      </FiltrosAdicionales>,
    );
    expect(screen.getByRole("button", { name: /Más filtros/ }).getAttribute("aria-expanded")).toBe(
      "true",
    );
    expect(screen.getByText("Ocultar")).toBeDefined();
    expect(
      screen.getByRole("tablist", { name: "Categorías de filtros adicionales" }),
    ).toBeDefined();
  });

  it("muestra una categoría a la vez e indica cuántos filtros activos tiene cada una", () => {
    renderizar({
      abierto: true,
      filtros: { edad_min: 25, nivel_academico_id: 2 },
    });

    expect(screen.getByText("2 activos")).toBeDefined();
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(4);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(tabs[0].textContent).toContain("1");
    expect(tabs[1].textContent).toContain("1");
    expect(tabs[2].textContent).not.toContain("1");
    expect(screen.getByRole("tabpanel").textContent).toContain("Campos del grupo");
  });

  it("permite cambiar de categoría con clic y con las flechas del teclado", () => {
    const { props } = renderizar({ abierto: true });
    fireEvent.click(screen.getByRole("tab", { name: /Formación/ }));
    expect(props.onCambiarGrupo).toHaveBeenCalledWith("formacion");

    const tabs = screen.getAllByRole("tab");
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(props.onCambiarGrupo).toHaveBeenLastCalledWith("formacion" satisfies GrupoAdicionalId);
    fireEvent.keyDown(tabs[0], { key: "End" });
    expect(props.onCambiarGrupo).toHaveBeenLastCalledWith("vivienda");
  });
});
