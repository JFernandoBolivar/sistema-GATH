import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { permisos: [] } } }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/modules/cargos/infrastructure/actions/cargos-actions", () => ({
  getCoordinacionesAction: vi.fn(async () => []),
  getDenominacionesAction: vi.fn(async () => [
    { id: 1, nombre: "ANALISTA DE TELECOMUNICACIONES" },
  ]),
  getDenominacionesEspecificasAction: vi.fn(async () => []),
  getDependenciasAction: vi.fn(async () => [{ id: 10, nombre: "GERENCIA DE GESTIÓN HUMANA" }]),
  getDireccionesGeneralesAction: vi.fn(async () => []),
  getDireccionesLineaAction: vi.fn(async () => []),
  getTiposNominaAction: vi.fn(async () => []),
}));

const { crearPuestoAction, editarPuestoAction } = vi.hoisted(() => ({
  crearPuestoAction: vi.fn(async () => ({ ok: true, data: {} })),
  editarPuestoAction: vi.fn(async () => ({ ok: true, data: {} })),
}));
vi.mock("../../infrastructure/actions/periodos-actions", () => ({
  crearPuestoAction,
  editarPuestoAction,
}));

import { FormularioPuesto } from "./periodo-detalle-view";

describe("FormularioPuesto", () => {
  it("selecciona el cargo del catálogo y deriva el título del puesto", async () => {
    const user = userEvent.setup();
    render(
      <FormularioPuesto
        periodoId="per-1"
        puesto={null}
        onCerrar={vi.fn()}
        onGuardado={vi.fn()}
      />,
    );

    await user.click(await screen.findByRole("combobox", { name: /Cargo \*/ }));
    await user.click(
      await screen.findByRole("option", { name: /ANALISTA DE TELECOMUNICACIONES/ }),
    );
    await user.click(screen.getByRole("combobox", { name: /Dependencia \*/ }));
    await user.click(await screen.findByRole("option", { name: /GERENCIA DE GESTIÓN HUMANA/ }));

    expect(screen.getAllByText("ANALISTA DE TELECOMUNICACIONES").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() =>
      expect(crearPuestoAction).toHaveBeenCalledWith(
        "per-1",
        expect.objectContaining({
          cargoId: 1,
          titulo: "ANALISTA DE TELECOMUNICACIONES",
          dependenciaId: 10,
          plazas: 1,
        }),
      ),
    );
  });
});
