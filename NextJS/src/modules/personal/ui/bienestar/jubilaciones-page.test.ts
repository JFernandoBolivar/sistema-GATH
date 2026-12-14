import { describe, expect, it } from "vitest";

import type { JubilacionItem } from "../../domain/entities/jubilacion";
import {
  claseEstado,
  etiquetaAlerta,
  etiquetaEstado,
  formatearFecha,
  textoRestante,
} from "./jubilaciones-ui";

function fila(overrides: Partial<JubilacionItem> = {}): JubilacionItem {
  return {
    clave: "1:MESES_3:2027-01-15",
    alerta_id: null,
    alerta_estado: "PENDIENTE",
    atendida_por_cedula: "",
    atendida_en: null,
    motivo_alerta: "",
    cedula: "12345678",
    nombres: "ANA",
    apellidos: "PEREZ",
    nombre_completo: "ANA PEREZ",
    sexo: "F",
    fecha_nacimiento: "1971-06-15",
    dependencia_id: 1,
    dependencia_nombre: "BIENESTAR SOCIAL",
    edad: 55,
    edad_requerida: 55,
    anios_servicio: 24.91,
    anios_requeridos: 25,
    fecha_edad: "2026-06-15",
    fecha_servicio: "2027-01-15",
    fecha_elegibilidad: "2027-01-15",
    meses_restantes: 3,
    dias_restantes: 80,
    estado_elegibilidad: "PROXIMO",
    hito: "MESES_3",
    motivos: [],
    cotizaciones_por_verificar: false,
    ...overrides,
  };
}

describe("panel de jubilaciones", () => {
  it("traduce el estado de elegibilidad y su color", () => {
    expect(etiquetaEstado("ELEGIBLE")).toBe("Elegible");
    expect(etiquetaEstado("PROXIMO")).toBe("Próximo");
    expect(etiquetaEstado("DATOS_INCOMPLETOS")).toBe("Datos incompletos");
    expect(claseEstado("ELEGIBLE")).toContain("emerald");
    expect(claseEstado("PROXIMO")).toContain("amber");
    expect(claseEstado("ANTECEDENTES_INCOMPLETOS")).toContain("red");
  });

  it("describe el tiempo restante sin inventar datos", () => {
    expect(textoRestante(fila())).toBe("3 meses");
    expect(textoRestante(fila({ meses_restantes: 1 }))).toBe("1 mes");
    expect(textoRestante(fila({ estado_elegibilidad: "ELEGIBLE" }))).toBe("Cumple los requisitos");
    expect(textoRestante(fila({ meses_restantes: null }))).toBe("—");
  });

  it("formatea la fecha y el estado de la alerta", () => {
    expect(formatearFecha("2027-01-15")).toContain("2027");
    expect(formatearFecha(null)).toBe("—");
    expect(etiquetaAlerta("PENDIENTE")).toBe("Pendiente");
    expect(etiquetaAlerta("ATENDIDA")).toBe("Atendida");
    expect(etiquetaAlerta("DESCARTADA")).toBe("Descartada");
  });
});
