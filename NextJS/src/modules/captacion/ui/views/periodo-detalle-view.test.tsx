import { beforeEach, describe, expect, it, vi } from "vitest";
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

const { crearPuestoAction, editarPuestoAction, crearRequisitoAction, editarRequisitoAction } =
  vi.hoisted(() => ({
    crearPuestoAction: vi.fn(async () => ({ ok: true, data: {} })),
    editarPuestoAction: vi.fn(async () => ({ ok: true, data: {} })),
    crearRequisitoAction: vi.fn(async () => ({ ok: true, data: {} })),
    editarRequisitoAction: vi.fn(async () => ({ ok: true, data: {} })),
  }));
vi.mock("../../infrastructure/actions/periodos-actions", () => ({
  crearPuestoAction,
  editarPuestoAction,
  crearRequisitoAction,
  editarRequisitoAction,
}));

import { FormularioPuesto, FormularioRequisito } from "./periodo-detalle-view";

beforeEach(() => {
  vi.clearAllMocks();
});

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


describe("FormularioRequisito", () => {
  it("elige el campo desde etiquetas amigables y guarda la clave interna", async () => {
    const user = userEvent.setup();
    render(
      <FormularioRequisito
        puestoId="pue-1"
        requisito={null}
        onCerrar={vi.fn()}
        onGuardado={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("radio", { name: /Formación académica/ }));
    await user.click(screen.getByRole("radio", { name: /Año de graduación/ }));
    expect(screen.getByText(/Año en que obtuvo el título/)).toBeInTheDocument();
    expect(screen.queryByText(/academico\.anio/)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/Descripción/), "Graduado en los últimos años");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() =>
      expect(crearRequisitoAction).toHaveBeenCalledWith(
        "pue-1",
        expect.objectContaining({
          campo: "academico.anio",
          categoria: "DESEABLE",
          descripcion: "Graduado en los últimos años",
        }),
      ),
    );
  });

  it("permite guardar y seguir agregando otro requisito sin cerrar la modal", async () => {
    const onCerrar = vi.fn();
    const onGuardado = vi.fn();
    const user = userEvent.setup();
    render(
      <FormularioRequisito
        puestoId="pue-1"
        requisito={null}
        onCerrar={onCerrar}
        onGuardado={onGuardado}
      />,
    );

    await user.click(screen.getByRole("radio", { name: /Formación académica/ }));
    await user.click(screen.getByRole("radio", { name: /Nivel académico/ }));
    await user.type(screen.getByLabelText(/Descripción/), "Nivel universitario");
    await user.click(screen.getByRole("button", { name: "Guardar y agregar otro" }));

    await waitFor(() => expect(crearRequisitoAction).toHaveBeenCalledTimes(1));
    expect(onGuardado).toHaveBeenCalled();
    expect(onCerrar).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Descripción/)).toHaveValue("");
    expect(screen.queryByRole("radio", { name: /Nivel académico/ })).not.toBeInTheDocument();
  });

  it("exige justificación cuando el requisito es legal", async () => {
    const user = userEvent.setup();
    render(
      <FormularioRequisito
        puestoId="pue-1"
        requisito={null}
        onCerrar={vi.fn()}
        onGuardado={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("radio", { name: /Legal/ }));
    await user.click(screen.getByRole("radio", { name: /Datos personales/ }));
    await user.click(screen.getByRole("radio", { name: /Nacionalidad/ }));
    await user.type(screen.getByLabelText(/Descripción/), "Ser venezolano");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText(/La justificación es obligatoria para requisitos legales/),
    ).toBeInTheDocument();
    expect(crearRequisitoAction).not.toHaveBeenCalled();
  });
});
