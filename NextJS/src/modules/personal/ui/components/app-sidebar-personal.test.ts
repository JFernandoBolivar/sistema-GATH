import { describe, expect, it } from "vitest";

import { MENU_PERSONAL } from "./menu-personal-activo";

const titulos = MENU_PERSONAL.map((item) => item.title);

describe("menú de Gestión de Personal Activo", () => {
  it("ubica Ingreso de personal justo después del registro de personal", () => {
    const registro = titulos.indexOf("Personal Trabajador");
    expect(registro).toBeGreaterThanOrEqual(0);
    expect(titulos.indexOf("Ingreso de personal")).toBe(registro + 1);
  });

  it("no ofrece Fe de vida en el módulo de activos (vive en pasivos)", () => {
    expect(titulos).not.toContain("Fe de vida");
  });

  it("ordena el submenú de ingreso según el flujo: períodos antes que postulantes", () => {
    const ingreso = MENU_PERSONAL.find((item) => item.title === "Ingreso de personal");
    expect(ingreso?.subMenu?.map((sub) => sub.title)).toEqual([
      "Resumen de ingreso",
      "Períodos de captación",
      "Postulantes",
      "Solicitudes de Presupuesto",
      "Aprobación de ingresos",
    ]);
  });
});
