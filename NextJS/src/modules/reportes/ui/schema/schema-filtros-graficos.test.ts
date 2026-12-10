import { describe, expect, it } from "vitest";

import { entradaReporteGraficoSchema, filtrosGraficoSchema } from "./schema-filtros-graficos";

describe("schema de filtros del panel gráfico", () => {
  it("convierte identificadores y números escritos como texto", () => {
    const resultado = filtrosGraficoSchema.parse({
      dependencia_id: "12",
      edad_min: "25",
      edad_max: "45",
      apn_min: "1.5",
    });

    expect(resultado.dependencia_id).toBe(12);
    expect(resultado.edad_min).toBe(25);
    expect(resultado.edad_max).toBe(45);
    expect(resultado.apn_min).toBe(1.5);
  });

  it("trata los campos vacíos como ausentes", () => {
    const resultado = filtrosGraficoSchema.parse({
      dependencia_id: "",
      sexo_id: "",
      fecha_ingreso_Desde: "",
    });

    expect(resultado.dependencia_id).toBeUndefined();
    expect(resultado.sexo_id).toBeUndefined();
    expect(resultado.fecha_ingreso_Desde).toBeUndefined();
  });

  it("rechaza una fecha con formato inválido", () => {
    const resultado = filtrosGraficoSchema.safeParse({ fecha_ingreso_Desde: "10/12/2026" });

    expect(resultado.success).toBe(false);
  });

  it("acepta una dimensión del catálogo y rechaza una desconocida", () => {
    expect(
      entradaReporteGraficoSchema.safeParse({
        condicion: "activo",
        agruparPor: "dependencia",
      }).success,
    ).toBe(true);

    expect(
      entradaReporteGraficoSchema.safeParse({
        condicion: "activo",
        agruparPor: "campo_inventado",
      }).success,
    ).toBe(false);
  });

  it("descarta filtros que no están en el contrato", () => {
    const resultado = entradaReporteGraficoSchema.parse({
      condicion: "pasivo",
      agruparPor: "sexo",
      filtros: { dependencia_id: 3, campo_inventado: 99 },
    });

    expect(resultado.filtros).toEqual({ dependencia_id: 3 });
  });
});
