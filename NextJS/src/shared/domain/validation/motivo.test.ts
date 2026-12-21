import { describe, expect, it } from "vitest";

import { limpiarTextoMotivo, validarTextoMotivo } from "./motivo";

describe("validarTextoMotivo", () => {
  it("acepta un motivo legible con números y signos de puntuación", () => {
    expect(
      validarTextoMotivo("Desactivación por retiro autorizado, Resolución N° 045-2026."),
    ).toBeNull();
  });

  it("rechaza símbolos no permitidos y cadenas sin texto legible", () => {
    expect(validarTextoMotivo("**********")).toContain("caracteres no permitidos");
    expect(validarTextoMotivo("***////")).toMatch(/mínimo 10|caracteres no permitidos/);
    expect(validarTextoMotivo("//////////")).toContain("texto legible");
    expect(validarTextoMotivo("a/////////")).toContain("texto legible");
    expect(validarTextoMotivo("1234567890")).toContain("texto legible");
  });

  it("respeta el mínimo configurado y permite vacío solo si es opcional", () => {
    expect(validarTextoMotivo("Corto")).toContain("mínimo 10 caracteres");
    expect(validarTextoMotivo("Corto", { min: 5 })).toBeNull();
    expect(validarTextoMotivo("", { obligatorio: false })).toBeNull();
  });
});

describe("limpiarTextoMotivo", () => {
  it("elimina símbolos prohibidos mientras se escribe", () => {
    expect(limpiarTextoMotivo("***////")).toBe("////");
    expect(limpiarTextoMotivo("Retiro *autorizado* <script>")).toBe("Retiro autorizado script");
  });
});
