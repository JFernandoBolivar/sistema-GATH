import { describe, expect, it } from "vitest";

import { compararGrados, ordenarGrados } from "./orden-grados";

describe("orden de grados", () => {
  it("ordena 1, 2, 9, 10, 99 numéricamente y no como texto", () => {
    const grados = [
      { nombre: "10" },
      { nombre: "99" },
      { nombre: "2" },
      { nombre: "1" },
      { nombre: "9" },
    ];
    expect(ordenarGrados(grados).map((g) => g.nombre)).toEqual(["1", "2", "9", "10", "99"]);
  });

  it("deja los valores no numéricos al final en orden alfabético", () => {
    expect(compararGrados("Sin especificar", "10")).toBeGreaterThan(0);
    expect(compararGrados("2", "10")).toBeLessThan(0);
  });
});
