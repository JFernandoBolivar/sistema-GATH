import { describe, expect, it } from "vitest";

import { NOMBRE_PROPIO, limpiarNombrePropio } from "./index";

describe("NOMBRE_PROPIO", () => {
  it("acepta nombres de país y parentesco con sus signos", () => {
    expect(NOMBRE_PROPIO.test("Guinea-Bisáu")).toBe(true);
    expect(NOMBRE_PROPIO.test("Côte d'Ivoire")).toBe(true);
    expect(NOMBRE_PROPIO.test("HIJO (A)")).toBe(true);
    expect(NOMBRE_PROPIO.test("Timor-Leste")).toBe(true);
  });

  it("rechaza cifras y símbolos raros", () => {
    expect(NOMBRE_PROPIO.test("Chile 2")).toBe(false);
    expect(NOMBRE_PROPIO.test("País #1")).toBe(false);
    expect(NOMBRE_PROPIO.test("***")).toBe(false);
  });

  it("limpia al escribir y pasa a mayúsculas", () => {
    expect(limpiarNombrePropio("Chile 2")).toBe("CHILE ");
    expect(limpiarNombrePropio("côte d'ivoire")).toBe("CÔTE D'IVOIRE");
    expect(limpiarNombrePropio("GUINEA-BISÁU")).toBe("GUINEA-BISÁU");
  });
});
