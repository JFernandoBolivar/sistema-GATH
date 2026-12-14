import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import type { ReglaParentescoDTO } from "../../application/dtos/reglas-catalogos-dto";
import { ReglasParentescoCelda, resumenReglas } from "./reglas-parentesco-celda";

function parentesco(overrides: Partial<ReglaParentescoDTO> = {}): ReglaParentescoDTO {
  return {
    id: 1,
    descripcion: "HIJO (A)",
    aplica_familiar: true,
    es_hijo: true,
    menor_a_cargo: false,
    sin_cedula_hasta_edad: 9,
    edad_minima: null,
    diferencia_minima: null,
    diferencia_tipo: "NINGUNA",
    sexo_permitido: "",
    soporte_sugerido: "",
    activo: true,
    ...overrides,
  };
}

describe("ReglasParentescoCelda", () => {
  it("resume todas las reglas configuradas", () => {
    const reglas = resumenReglas(
      parentesco({
        menor_a_cargo: true,
        edad_minima: 18,
        diferencia_minima: 12,
        diferencia_tipo: "MENOR",
        sexo_permitido: "F",
      }),
    );
    expect(reglas).toEqual([
      "Hijo",
      "Menor a cargo",
      "Sin cédula < 9",
      "Edad ≥ 18",
      "Dif. ≥ 12 menor",
      "Sexo F",
    ]);
  });

  it("muestra solo dos etiquetas y oculta el resto tras «+N más»", () => {
    render(
      <ReglasParentescoCelda
        parentesco={parentesco({
          menor_a_cargo: true,
          edad_minima: 18,
          diferencia_minima: 12,
          diferencia_tipo: "MENOR",
          sexo_permitido: "F",
        })}
      />,
    );
    expect(screen.getByText("Hijo")).toBeInTheDocument();
    expect(screen.getByText("Menor a cargo")).toBeInTheDocument();
    expect(screen.queryByText("Edad ≥ 18")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\+4 más/ })).toBeInTheDocument();
  });

  it("muestra el detalle cuando hay soporte pero pocas reglas", () => {
    render(
      <ReglasParentescoCelda parentesco={parentesco({ soporte_sugerido: "PARTIDA DE NACIMIENTO" })} />,
    );
    expect(screen.getByRole("button", { name: /Ver detalle/ })).toBeInTheDocument();
  });

  it("indica cuando no hay reglas", () => {
    render(
      <ReglasParentescoCelda
        parentesco={parentesco({
          es_hijo: false,
          sin_cedula_hasta_edad: null,
        })}
      />,
    );
    expect(screen.getByText("Sin reglas")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
