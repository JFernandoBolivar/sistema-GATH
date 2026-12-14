import { describe, expect, it } from "vitest";

import { cambiosMiCarnet } from "./cambios-mi-carnet";

describe("guardado de Mi carnet", () => {
  it("guarda los usuarios antes de activar «Usuarios específicos»", () => {
    expect(cambiosMiCarnet("usuarios_especificos", "12345678")).toEqual([
      { clave: "carnetizacion.mi_carnet_usuarios", valor: "12345678" },
      { clave: "carnetizacion.mi_carnet_alcance", valor: "usuarios_especificos" },
    ]);
  });

  it("con otros alcances solo guarda el alcance", () => {
    expect(cambiosMiCarnet("todos", "")).toEqual([
      { clave: "carnetizacion.mi_carnet_alcance", valor: "todos" },
    ]);
    expect(cambiosMiCarnet("activos", "12345678")).toEqual([
      { clave: "carnetizacion.mi_carnet_alcance", valor: "activos" },
    ]);
  });
});
