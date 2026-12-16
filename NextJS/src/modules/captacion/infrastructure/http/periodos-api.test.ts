import { describe, expect, it, vi } from "vitest";

const { post, patch } = vi.hoisted(() => ({
  post: vi.fn(),
  patch: vi.fn(),
}));

vi.mock("@/shared/infrastructure/http/fetcher-api", () => ({
  apiClient: { post, patch },
}));

import { periodosApi } from "./periodos-api";

const puestoRespuesta = {
  id: "p1",
  periodo_id: "per1",
  titulo: "ANALISTA",
  codigo: "",
  cargo_id: 1,
  cargo_especifico_id: 2,
  tipo_nomina_id: 3,
  direccion_general_id: 4,
  direccion_linea_id: 5,
  coordinacion_id: 6,
  dependencia_id: 7,
  plazas: 2,
  ubicacion: "",
  modalidad: "",
  activo: true,
  requisitos: [],
};

const datos = {
  titulo: "ANALISTA",
  codigo: "",
  plazas: 2,
  ubicacion: "",
  modalidad: "",
  cargoId: 1,
  cargoEspecificoId: 2,
  tipoNominaId: 3,
  direccionGeneralId: 4,
  direccionLineaId: 5,
  coordinacionId: 6,
  dependenciaId: 7,
  activo: true,
};

describe("periodosApi · puestos", () => {
  it("envía todos los campos de catálogo al crear un cargo del período", async () => {
    post.mockResolvedValueOnce({ data: puestoRespuesta });
    await periodosApi.crearPuesto("per1", datos);
    expect(post).toHaveBeenCalledWith(
      "/api/v1/postulacion/periodos/per1/puestos/",
      expect.objectContaining({
        cargo_id: 1,
        cargo_especifico_id: 2,
        tipo_nomina_id: 3,
        direccion_general_id: 4,
        direccion_linea_id: 5,
        coordinacion_id: 6,
        dependencia_id: 7,
      }),
    );
  });

  it("envía todos los campos de catálogo al editar un cargo", async () => {
    patch.mockResolvedValueOnce({ data: puestoRespuesta });
    await periodosApi.editarPuesto("p1", datos);
    expect(patch).toHaveBeenCalledWith(
      "/api/v1/postulacion/puestos/p1/",
      expect.objectContaining({
        cargo_id: 1,
        cargo_especifico_id: 2,
        tipo_nomina_id: 3,
        direccion_general_id: 4,
        direccion_linea_id: 5,
        coordinacion_id: 6,
        dependencia_id: 7,
      }),
    );
  });
});
