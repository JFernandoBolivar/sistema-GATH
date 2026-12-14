import { describe, expect, it } from "vitest";

import type { ParametroDTO } from "../../application/dtos/parametro-dto";
import {
  etiquetaValorParametro,
  normalizarValorParametro,
  validarValorParametro,
} from "./schema-parametros";

function parametro(overrides: Partial<ParametroDTO>): ParametroDTO {
  return {
    clave: "plazos.password_inicial_dias",
    etiqueta: "Vigencia",
    descripcion: "",
    grupo: "plazos",
    tipo: "entero",
    valor: "7",
    defecto: "7",
    minimo: 1,
    maximo: 365,
    actualizadoPorId: null,
    actualizadoEn: null,
    opciones: [],
    ...overrides,
  };
}

const OPCIONES_RETENCION = [
  { valor: "30", etiqueta: "1 mes" },
  { valor: "365", etiqueta: "1 año" },
  { valor: "0", etiqueta: "Nunca" },
];

describe("parámetros con opciones (retención)", () => {
  const p = parametro({ valor: "365", opciones: OPCIONES_RETENCION, minimo: null, maximo: null });

  it("acepta solo las opciones, salvo el valor ya guardado", () => {
    expect(validarValorParametro(p, "0")).toBeNull();
    expect(validarValorParametro(p, "30")).toBeNull();
    expect(validarValorParametro(p, "45")).not.toBeNull();
    expect(validarValorParametro(parametro({ ...p, valor: "45" }), "45")).toBeNull();
  });

  it("muestra la etiqueta y marca los valores personalizados", () => {
    expect(etiquetaValorParametro(p, "0")).toBe("Nunca");
    expect(etiquetaValorParametro(p, "365")).toBe("1 año");
    expect(etiquetaValorParametro(p, "45")).toBe("45 días (personalizado)");
    expect(etiquetaValorParametro(parametro({}), "7")).toBe("7");
  });
});

describe("validarValorParametro", () => {
  it("acepta un entero dentro del rango y rechaza fuera o no numérico", () => {
    const p = parametro({});
    expect(validarValorParametro(p, "7")).toBeNull();
    expect(validarValorParametro(p, "0")).toContain("mínimo");
    expect(validarValorParametro(p, "366")).toContain("máximo");
    expect(validarValorParametro(p, "siete")).toContain("entero");
  });

  it("acepta solo true/false en un booleano", () => {
    const p = parametro({ tipo: "booleano", minimo: null, maximo: null });
    expect(validarValorParametro(p, "true")).toBeNull();
    expect(validarValorParametro(p, "sí")).not.toBeNull();
  });

  it("muestra Activado/Desactivado en lugar de true/false", () => {
    const p = parametro({ tipo: "booleano", minimo: null, maximo: null });
    expect(etiquetaValorParametro(p, "true")).toBe("Activado");
    expect(etiquetaValorParametro(p, "false")).toBe("Desactivado");
  });

  it("valida la lista de días de recordatorio y la normaliza", () => {
    const p = parametro({
      clave: "fe_de_vida.dias_recordatorio",
      tipo: "texto",
      minimo: null,
      maximo: null,
      seleccionMultiple: true,
      opciones: [30, 15, 7, 3, 1].map((d) => ({ valor: String(d), etiqueta: `${d} días` })),
    });
    expect(validarValorParametro(p, "30,15,7,3,1")).toBeNull();
    expect(validarValorParametro(p, "0,abc")).toContain("no son válidas");
    expect(validarValorParametro(p, "")).toContain("al menos una opción");
    expect(validarValorParametro(p, "4")).toContain("no son válidas");
    expect(normalizarValorParametro(p, "7, 30, 7, 1")).toBe("30,7,1");
    expect(etiquetaValorParametro(p, "30,1")).toBe("30 días, 1 días");
  });

  it("rechaza un texto vacío", () => {
    expect(validarValorParametro(parametro({ tipo: "texto" }), "   ")).not.toBeNull();
  });

  it("valida y acepta lista de cédulas para mi_carnet_usuarios", () => {
    const p = parametro({
      clave: "carnetizacion.mi_carnet_usuarios",
      tipo: "texto",
      minimo: null,
      maximo: null,
    });
    expect(validarValorParametro(p, "")).toBeNull();
    expect(validarValorParametro(p, "12345678, 87654321")).toBeNull();
    expect(validarValorParametro(p, "12345678, abc")).toContain("no es una cédula válida");
  });
});

describe("parámetros de jubilación", () => {
  const p = parametro({
    clave: "jubilaciones.meses_aviso",
    tipo: "texto",
    valor: "12,6,3",
    defecto: "12,6,3",
    minimo: null,
    maximo: null,
    seleccionMultiple: true,
    opciones: [12, 6, 3, 1].map((m) => ({ valor: String(m), etiqueta: `${m} meses` })),
  });

  it("valida, ordena y elimina repetidos en los meses de aviso", () => {
    expect(validarValorParametro(p, "3, 12, 6, 6")).toBeNull();
    expect(normalizarValorParametro(p, "3, 12, 6, 6")).toBe("12,6,3");
    expect(validarValorParametro(p, "0")).toContain("no son válidas");
    expect(validarValorParametro(p, "61")).toContain("no son válidas");
    expect(validarValorParametro(p, "")).toContain("al menos una opción");
  });
});
