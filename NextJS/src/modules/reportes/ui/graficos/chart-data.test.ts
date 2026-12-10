import { describe, expect, it } from "vitest";

import {
  alturaBarras,
  construirDatosGrafico,
  formatearNumero,
  formatearPorcentaje,
  truncarEtiqueta,
} from "./chart-data";

describe("construirDatosGrafico", () => {
  it("ordena de mayor a menor y calcula el porcentaje sobre el total de personas", () => {
    const resultado = construirDatosGrafico(
      [
        { etiqueta: "RRHH", total: 25 },
        { etiqueta: "OPERACIONES", total: 75 },
      ],
      100,
      0,
    );

    expect(resultado.datos.map((item) => item.etiqueta)).toEqual(["OPERACIONES", "RRHH"]);
    expect(resultado.datos[0].porcentaje).toBe(75);
    expect(resultado.datos[1].porcentaje).toBe(25);
    expect(resultado.totalCategorias).toBe(2);
    expect(resultado.mayor?.etiqueta).toBe("OPERACIONES");
    expect(resultado.otros).toBeNull();
  });

  it("recorta el Top N y agrupa el resto en «Otros»", () => {
    const resultado = construirDatosGrafico(
      [
        { etiqueta: "A", total: 50 },
        { etiqueta: "B", total: 30 },
        { etiqueta: "C", total: 15 },
        { etiqueta: "D", total: 5 },
      ],
      100,
      2,
    );

    expect(resultado.datos).toHaveLength(3);
    expect(resultado.datos[0].etiqueta).toBe("A");
    expect(resultado.datos[1].etiqueta).toBe("B");
    expect(resultado.datos[2]).toMatchObject({ etiqueta: "Otros (2)", total: 20 });
    expect(resultado.otros?.porcentaje).toBe(20);
    expect(resultado.restantes).toBe(2);
  });

  it("normaliza etiquetas vacías y descarta categorías sin personas", () => {
    const resultado = construirDatosGrafico(
      [
        { etiqueta: "", total: 2 },
        { etiqueta: "   ", total: 0 },
        { etiqueta: "CONATEL", total: 3 },
      ],
      5,
      0,
    );

    expect(resultado.datos).toEqual([
      expect.objectContaining({ etiqueta: "CONATEL", total: 3 }),
      expect.objectContaining({ etiqueta: "Sin especificar", total: 2 }),
    ]);
  });

  it("usa la suma de categorías cuando el total de personas llega en cero", () => {
    const resultado = construirDatosGrafico(
      [
        { etiqueta: "A", total: 1 },
        { etiqueta: "B", total: 3 },
      ],
      0,
      0,
    );

    expect(resultado.totalPersonas).toBe(4);
    expect(resultado.datos[1].porcentaje).toBe(25);
  });

  it("devuelve un resultado vacío sin categorías", () => {
    const resultado = construirDatosGrafico([], 0, 10);

    expect(resultado.datos).toEqual([]);
    expect(resultado.mayor).toBeNull();
    expect(resultado.otros).toBeNull();
    expect(resultado.totalCategorias).toBe(0);
  });
});

describe("formato y presentación", () => {
  it("formatea números y porcentajes en es-VE", () => {
    expect(formatearNumero(1248)).toBe("1.248");
    expect(formatearPorcentaje(48.2)).toBe("48,2 %");
  });

  it("trunca etiquetas largas", () => {
    expect(truncarEtiqueta("DIRECCIÓN GENERAL DE TECNOLOGÍA", 10)).toBe("DIRECCIÓN…");
    expect(truncarEtiqueta("RRHH", 10)).toBe("RRHH");
  });

  it("crece con la cantidad de barras y respeta el mínimo", () => {
    expect(alturaBarras(1)).toBe(280);
    expect(alturaBarras(10)).toBe(412);
    expect(alturaBarras(100)).toBe(720);
  });
});
