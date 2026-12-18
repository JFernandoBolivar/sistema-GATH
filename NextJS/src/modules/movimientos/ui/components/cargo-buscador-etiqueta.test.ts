import { describe, expect, it } from "vitest";

import type { CargoAsignacionDTO } from "@/modules/cargos/application/dtos/cargo-dto";
import { etiquetaCargo } from "./cargo-etiqueta";

const BASE: CargoAsignacionDTO = {
  id: 1,
  codigo: "A-001",
  empleadoCedula: null,
  denominacionId: 1,
  denominacionNombre: "ANALISTA",
  especificaId: 1,
  especificaNombre: "ANALISTA I",
  tipoNominaId: 1,
  tipoNominaNombre: "CONTRATADO",
  estatusId: 1,
  estatusNombre: "ACTIVO",
  dependenciaId: null,
  dependenciaNombre: null,
  direccionGeneralId: null,
  direccionGeneralNombre: null,
  direccionLineaId: null,
  direccionLineaNombre: null,
  coordinacionId: null,
  coordinacionNombre: null,
  observaciones: null,
  estaVacante: false,
};

describe("etiquetaCargo", () => {
  it("muestra nombre y cédula del titular cuando ambos existen", () => {
    expect(
      etiquetaCargo({ ...BASE, empleadoNombre: "JUAN PÉREZ", empleadoCedula: "12345678" }),
    ).toBe("A-001 - ANALISTA (ANALISTA I) — Titular: JUAN PÉREZ (C.I. 12345678)");
  });

  it("muestra el nombre aunque falte la cédula", () => {
    expect(etiquetaCargo({ ...BASE, empleadoNombre: "JUAN PÉREZ", empleadoCedula: null })).toBe(
      "A-001 - ANALISTA (ANALISTA I) — Titular: JUAN PÉREZ",
    );
  });

  it("cae a la cédula si no llegó el nombre y marca vacante si no hay titular", () => {
    expect(etiquetaCargo({ ...BASE, empleadoNombre: null, empleadoCedula: "12345678" })).toBe(
      "A-001 - ANALISTA (ANALISTA I) — Titular: C.I. 12345678",
    );
    expect(etiquetaCargo(BASE)).toBe("A-001 - ANALISTA (ANALISTA I) — (Vacante)");
  });
});
