import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import { POST } from "./route";

vi.mock("@/shared/infrastructure/http/fetcher-api", () => ({
  apiClient: { getBlobConRespuesta: vi.fn() },
}));

const getBlob = vi.mocked(apiClient.getBlobConRespuesta);

function pedir(body: Record<string, unknown>) {
  return POST(
    new NextRequest("http://localhost:3001/api/reports/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

function respuestaPdf() {
  return {
    blob: new Blob(["%PDF-1.4"]),
    headers: new Headers(),
    status: 200,
  };
}

describe("POST /api/reports/pdf", () => {
  beforeEach(() => {
    getBlob.mockReset();
  });

  it("reenvía las columnas como parámetro de control y no como filtro", async () => {
    getBlob.mockResolvedValue(respuestaPdf());

    const respuesta = await pedir({
      categoria: "empleados",
      filtros: { dependencia_id: 7 },
      agrupar_por: "direccion_general",
      tipo_reporte: "lista",
      columnas: ["cedula", "nombres", "apellidos", "fecha_nacimiento"],
    });

    expect(respuesta.status).toBe(200);
    expect(getBlob).toHaveBeenCalledWith("/api/v1/reportes/personal-activo/pdf/", {
      params: {
        dependencia_id: 7,
        agrupar_por: "direccion_general",
        tipo_reporte: "lista",
        columnas: "cedula,nombres,apellidos,fecha_nacimiento",
      },
    });
  });

  it("marca el origen de egresados para que el backend titule correctamente el PDF", async () => {
    getBlob.mockResolvedValue(respuestaPdf());

    await pedir({
      categoria: "egresados",
      filtros: { fecha_egreso_Desde: "2026-01-01" },
      columnas: ["cedula", "nombres", "apellidos", "motivo_egreso"],
    });

    expect(getBlob).toHaveBeenCalledWith("/api/v1/reportes/pasivos/pdf/", {
      params: {
        fecha_egreso_Desde: "2026-01-01",
        columnas: "cedula,nombres,apellidos,motivo_egreso",
        origen: "egresados",
      },
    });
  });

  it("rechaza columnas que no son una lista de textos sin llamar al backend", async () => {
    const respuesta = await pedir({ categoria: "empleados", columnas: "cedula,nombres" });

    expect(respuesta.status).toBe(400);
    expect((await respuesta.json()).error).toContain("lista de textos");
    expect(getBlob).not.toHaveBeenCalled();
  });

  it("rechaza una lista vacía de columnas sin llamar al backend", async () => {
    const respuesta = await pedir({ categoria: "empleados", columnas: [] });

    expect(respuesta.status).toBe(400);
    expect((await respuesta.json()).error).toContain("al menos una columna");
    expect(getBlob).not.toHaveBeenCalled();
  });

  it("propaga la exportación asíncrona 202", async () => {
    getBlob.mockResolvedValue({
      blob: new Blob([
        JSON.stringify({ status: "success", data: { id: "abc", estado: "PENDIENTE" } }),
      ]),
      headers: new Headers(),
      status: 202,
    });

    const respuesta = await pedir({
      categoria: "familiares",
      columnas: ["cedula_empleado", "nombre_empleado", "cedula_familiar", "nombre_familiar"],
    });

    expect(respuesta.status).toBe(202);
    expect(respuesta.headers.get("content-type")).toBe("application/json");
    expect((await respuesta.json()).data.id).toBe("abc");
  });
});
