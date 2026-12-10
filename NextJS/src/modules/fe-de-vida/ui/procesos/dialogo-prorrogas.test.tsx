import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";

const listar = vi.fn();
const extender = vi.fn();
const conceder = vi.fn();
const concederLote = vi.fn();
const participantes = vi.fn();

vi.mock("../../infrastructure/actions/fe-de-vida-actions", () => ({
  listarProrrogasAction: (...a: unknown[]) => listar(...a),
  extenderProrrogaAction: (...a: unknown[]) => extender(...a),
  prorrogarProcesoAction: (...a: unknown[]) => conceder(...a),
  prorrogarProcesoLoteAction: (...a: unknown[]) => concederLote(...a),
  buscarParticipantesProrrogaAction: (...a: unknown[]) => participantes(...a),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { DialogoProrrogas } from "./dialogo-prorrogas";

const proceso = {
  id: "p1",
  nombre: "Fe de vida 2026",
  estado: "CERRADO" as const,
  apertura: "2026-11-01T00:00:00Z",
  cierre: "2026-11-18T00:00:00Z",
  cierreReal: "2026-11-18T00:00:00Z",
  tiposNomina: [],
  diasRecordatorio: [],
  prorrogas: { total: 2, vigentes: 1, generalVigente: true, individualesVigentes: 0, hasta: "2026-11-29T22:05:00Z" },
};

const vigente = {
  id: "pr2", procesoId: "p1", cedula: "", general: true, nuevaFechaLimite: "2026-11-29T22:05:00Z",
  motivo: "Extensión general", concedidaPor: "20000002", estado: "VIGENTE" as const,
  reemplazadaPor: null, reemplazadaEn: null,
};
const reemplazada = {
  id: "pr1", procesoId: "p1", cedula: "", general: true, nuevaFechaLimite: "2026-11-25T22:05:00Z",
  motivo: "Primera prórroga", concedidaPor: "20000002", estado: "REEMPLAZADA" as const,
  reemplazadaPor: "pr2", reemplazadaEn: "2026-11-19T10:00:00Z",
};

function renderDialogo() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <DialogoProrrogas proceso={proceso} onCerrar={vi.fn()} />
    </SWRConfig>,
  );
}

describe("DialogoProrrogas", () => {
  beforeEach(() => {
    listar.mockReset().mockResolvedValue({ ok: true, mensaje: "", datos: [vigente, reemplazada] });
    extender.mockReset().mockResolvedValue({ ok: true, mensaje: "Prórroga extendida.", datos: vigente });
    conceder.mockReset();
    concederLote.mockReset();
    participantes.mockReset().mockResolvedValue({ ok: true, mensaje: "", datos: [] });
  });

  it("muestra la vigente con Extender y la anterior como reemplazada", async () => {
    renderDialogo();
    expect(await screen.findByText("Vigente")).toBeInTheDocument();
    expect(screen.getByText("Reemplazada")).toBeInTheDocument();
    expect(screen.getByText(/Reemplazada por una prórroga posterior/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Extender prórroga general/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Conceder nueva prórroga/i })).toBeInTheDocument();
  });

  it("abre el formulario de extensión en su propia vista y oculta el historial", async () => {
    renderDialogo();
    await userEvent.click(await screen.findByRole("button", { name: /^Extender prórroga general/i }));

    expect(screen.getByLabelText(/Nueva fecha límite/i, { selector: "#ext-fecha" })).toBeInTheDocument();
    expect(screen.queryByText("Historial")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Conceder nueva prórroga/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Volver al historial/i })).toBeInTheDocument();
  });

  it("vuelve al historial sin cerrar el diálogo", async () => {
    renderDialogo();
    await userEvent.click(await screen.findByRole("button", { name: /^Extender prórroga general/i }));
    await userEvent.click(screen.getByRole("button", { name: /Volver al historial/i }));

    expect(await screen.findByText("Historial")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Extender prórroga general/i })).toBeInTheDocument();
  });

  it("no envía la extensión cuando la fecha no es posterior a la vigente", async () => {
    renderDialogo();
    await userEvent.click(await screen.findByRole("button", { name: /^Extender prórroga general/i }));
    fireEvent.change(screen.getByLabelText(/Nueva fecha límite/i, { selector: "#ext-fecha" }), {
      target: { value: "2026-11-20T10:00" },
    });
    await userEvent.type(
      screen.getByLabelText(/Motivo de la extensión/i),
      "Se intenta ampliar el plazo sin superar la fecha vigente.",
    );
    await userEvent.click(screen.getByRole("button", { name: /Extender prórroga/i }));

    expect(await screen.findByText(/debe ser posterior al/i)).toBeInTheDocument();
    expect(extender).not.toHaveBeenCalled();
    // Sigue en el formulario para corregir la fecha sin perder lo escrito.
    expect(screen.queryByText("Historial")).not.toBeInTheDocument();
  });

  it("concede una nueva prórroga general desde su propia vista y vuelve al historial", async () => {
    conceder.mockResolvedValue({ ok: true, mensaje: "Prórroga concedida.", datos: vigente });
    renderDialogo();
    await userEvent.click(await screen.findByRole("button", { name: /Conceder nueva prórroga/i }));

    expect(screen.getByRole("radio", { name: /General \(todo el proceso\)/i })).toBeChecked();
    expect(screen.queryByText("Historial")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nueva fecha límite/i, { selector: "#pr-fecha" }), {
      target: { value: "2026-12-15T10:00" },
    });
    await userEvent.type(screen.getByLabelText(/Motivo$/i), "Prórroga general solicitada por Bienestar.");
    await userEvent.click(screen.getByRole("button", { name: /^Conceder prórroga$/i }));

    await waitFor(() =>
      expect(conceder).toHaveBeenCalledWith("p1", {
        nuevaFechaLimite: "2026-12-15T10:00",
        motivo: "Prórroga general solicitada por Bienestar.",
      }),
    );
    expect(concederLote).not.toHaveBeenCalled();
    expect(await screen.findByText("Historial")).toBeInTheDocument();
  });

  it("concede una prórroga individual a varios pasivos del alcance", async () => {
    participantes.mockResolvedValue({
      ok: true,
      mensaje: "",
      datos: [
        { cedula: "7660372", nombres: "ELIZABETH DEL CARMEN", apellidos: "ACOSTA RAMOS" },
        { cedula: "10532325", nombres: "GLADY", apellidos: "AGUILAR" },
      ],
    });
    concederLote.mockResolvedValue({
      ok: true,
      mensaje: "2 prórroga(s) concedida(s).",
      datos: [vigente, { ...vigente, id: "pr3", cedula: "10532325", general: false }],
    });
    renderDialogo();
    await userEvent.click(await screen.findByRole("button", { name: /Conceder nueva prórroga/i }));
    await userEvent.click(screen.getByRole("radio", { name: /Pasivos específicos/i }));

    await userEvent.click(await screen.findByRole("checkbox", { name: /7660372/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /10532325/ }));
    expect(screen.getByText("Seleccionados (2)")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Nueva fecha límite/i, { selector: "#pr-fecha" }), {
      target: { value: "2026-12-15T10:00" },
    });
    await userEvent.type(screen.getByLabelText(/Motivo$/i), "Prórroga individual a pasivos del alcance.");
    await userEvent.click(screen.getByRole("button", { name: /^Conceder prórrogas$/i }));

    await waitFor(() =>
      expect(concederLote).toHaveBeenCalledWith("p1", {
        nuevaFechaLimite: "2026-12-15T10:00",
        motivo: "Prórroga individual a pasivos del alcance.",
        cedulas: ["7660372", "10532325"],
      }),
    );
    expect(conceder).not.toHaveBeenCalled();
    expect(await screen.findByText("Historial")).toBeInTheDocument();
  });

  it("no permite enviar pasivos específicos sin seleccionar ninguno", async () => {
    renderDialogo();
    await userEvent.click(await screen.findByRole("button", { name: /Conceder nueva prórroga/i }));
    await userEvent.click(screen.getByRole("radio", { name: /Pasivos específicos/i }));

    fireEvent.change(screen.getByLabelText(/Nueva fecha límite/i, { selector: "#pr-fecha" }), {
      target: { value: "2026-12-15T10:00" },
    });
    await userEvent.type(screen.getByLabelText(/Motivo$/i), "Intento sin pasivos seleccionados.");
    await userEvent.click(screen.getByRole("button", { name: /^Conceder prórrogas$/i }));

    expect(await screen.findByText(/Seleccione al menos un pasivo/i)).toBeInTheDocument();
    expect(concederLote).not.toHaveBeenCalled();
    expect(conceder).not.toHaveBeenCalled();
  });

  it("extiende la prórroga vigente con nueva fecha y motivo", async () => {
    renderDialogo();
    await userEvent.click(await screen.findByRole("button", { name: /^Extender prórroga general/i }));
    expect(screen.getByText(/Al extenderla, la anterior quedará en el historial/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Nueva fecha límite/i, { selector: "#ext-fecha" }), {
      target: { value: "2026-12-01T10:00" },
    });
    await userEvent.type(
      screen.getByLabelText(/Motivo de la extensión/i),
      "Se amplía el plazo por solicitud de Bienestar.",
    );
    await userEvent.click(screen.getByRole("button", { name: /Extender prórroga/i }));
    await waitFor(() =>
      expect(extender).toHaveBeenCalledWith("p1", "pr2", {
        nuevaFechaLimite: "2026-12-01T10:00",
        motivo: "Se amplía el plazo por solicitud de Bienestar.",
      }),
    );
  });
});
