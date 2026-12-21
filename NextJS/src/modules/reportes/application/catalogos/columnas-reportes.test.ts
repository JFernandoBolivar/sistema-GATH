import { describe, expect, it } from "vitest";

import { schemaReportCode } from "../../ui/schema/schemaReportCode";
import { schemaReportEmployee } from "../../ui/schema/report-schema-employee";
import { schemaReportFamily } from "../../ui/schema/report-schema-family";
import { schemaReportLeaving } from "../../ui/schema/report-schema-leaving";
import {
  ANCHO_UTIL_PDF_MM,
  MAX_COLUMNAS_PDF,
  alternarColumna,
  catalogoDeCategoria,
  columnasObligatorias,
  columnasPorDefecto,
  definicionesColumna,
  moverColumna,
  validarColumnasReporte,
} from "./columnas-reportes";

const DEFAULTS: Record<string, string[]> = {
  empleados: [
    "#",
    "codigo",
    "cedula",
    "nombres",
    "apellidos",
    "fecha_ingreso",
    "sexo",
    "tipo_nomina",
    "cargo",
    "organismo_adscrito",
  ],
  pasivos: [
    "#",
    "cedula",
    "nombres",
    "apellidos",
    "tipo_pasivo",
    "pais",
    "fecha_egreso",
    "contacto",
  ],
  egresados: [
    "#",
    "cedula",
    "nombres",
    "apellidos",
    "tipo_pasivo",
    "pais",
    "fecha_egreso",
    "contacto",
  ],
  familiares: [
    "#",
    "cedula_empleado",
    "nombre_empleado",
    "cedula_familiar",
    "nombre_familiar",
    "parentesco",
    "fecha_nacimiento",
    "sexo",
  ],
  "familiares-pasivos": [
    "#",
    "cedula_empleado",
    "nombre_empleado",
    "cedula_familiar",
    "nombre_familiar",
    "parentesco",
    "fecha_nacimiento",
    "sexo",
  ],
  asignaciones: [
    "#",
    "codigo",
    "cedula",
    "empleado",
    "cargo",
    "cargo_especifico",
    "grado",
    "tipo_nomina",
    "organismo_adscrito",
    "estatus",
  ],
  codigos: [
    "#",
    "codigo",
    "cedula",
    "empleado",
    "cargo",
    "cargo_especifico",
    "grado",
    "tipo_nomina",
    "organismo_adscrito",
    "estatus",
  ],
};

describe("catálogo de columnas de PDF", () => {
  it("conserva las columnas por defecto actuales en las cuatro pantallas", () => {
    for (const [categoria, esperadas] of Object.entries(DEFAULTS)) {
      expect(columnasPorDefecto(categoria)).toEqual(esperadas);
      expect(catalogoDeCategoria(categoria)).not.toBeNull();
    }
  });

  it("marca cédula y nombre como obligatorios en cada reporte", () => {
    expect(columnasObligatorias("empleados")).toEqual(["cedula", "nombres", "apellidos"]);
    expect(columnasObligatorias("familiares")).toEqual([
      "cedula_empleado",
      "nombre_empleado",
      "cedula_familiar",
      "nombre_familiar",
    ]);
    expect(columnasObligatorias("egresados")).toEqual(["cedula", "nombres", "apellidos"]);
    expect(columnasObligatorias("codigos")).toEqual(["cedula", "empleado"]);
  });

  it("incluye fecha de nacimiento y dirección exacta en trabajadores", () => {
    expect(definicionesColumna("empleados").map((d) => d.clave)).toEqual(
      expect.arrayContaining(["fecha_nacimiento", "direccion_exacta", "condicion_vivienda"]),
    );
  });

  it("valida la selección y respeta el orden solicitado", () => {
    const seleccion = ["apellidos", "cedula", "nombres", "cargo"];
    expect(validarColumnasReporte("empleados", seleccion)).toEqual({
      ok: true,
      columnas: seleccion,
    });
  });

  it("acepta el ejemplo de trabajadores sin tipo de nómina con fecha y dirección", () => {
    const seleccion = [
      "#",
      "codigo",
      "cedula",
      "nombres",
      "apellidos",
      "fecha_ingreso",
      "sexo",
      "cargo",
      "organismo_adscrito",
      "fecha_nacimiento",
      "direccion_exacta",
    ];
    expect(seleccion).toHaveLength(11);
    expect(validarColumnasReporte("empleados", seleccion).ok).toBe(true);
  });

  it("rechaza vacío, duplicadas, desconocidas y falta de obligatorias", () => {
    expect(validarColumnasReporte("empleados", [])).toMatchObject({ ok: false });
    expect(
      validarColumnasReporte("empleados", ["cedula", "cedula", "nombres", "apellidos"]),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("duplicadas"),
    });
    expect(
      validarColumnasReporte("empleados", ["cedula", "nombres", "apellidos", "inventada"]),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining("no válidas"),
    });
    expect(validarColumnasReporte("empleados", ["cedula", "nombres"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("obligatorias"),
    });
  });

  it("rechaza más de 11 columnas y combinaciones que no caben", () => {
    const doce = [...columnasPorDefecto("empleados"), "grado", "estatus"];
    expect(doce.length).toBeGreaterThan(MAX_COLUMNAS_PDF);
    expect(validarColumnasReporte("empleados", doce)).toMatchObject({
      ok: false,
      error: expect.stringContaining("máximo 11 columnas"),
    });

    const anchas = [
      "cedula",
      "nombres",
      "apellidos",
      "direccion_exacta",
      "cargo",
      "cargo_especifico",
      "organismo_adscrito",
      "direccion_general",
      "direccion_linea",
      "dependencia",
      "municipio_residencia",
    ];
    const suma = anchas.reduce(
      (total, clave) =>
        total + (definicionesColumna("empleados").find((d) => d.clave === clave)?.anchoMinMm ?? 0),
      0,
    );
    expect(suma).toBeGreaterThan(ANCHO_UTIL_PDF_MM);
    expect(validarColumnasReporte("empleados", anchas)).toMatchObject({
      ok: false,
      error: expect.stringContaining("no cabe en el ancho"),
    });
  });

  it("no permite desmarcar obligatorias ni exceder el límite al alternar", () => {
    const base = columnasPorDefecto("empleados");
    expect(alternarColumna("empleados", base, "cedula", false)).toEqual(base);
    expect(alternarColumna("empleados", base, "nombres", false)).toEqual(base);
    expect(alternarColumna("empleados", base, "tipo_nomina", false)).not.toContain("tipo_nomina");
    expect(alternarColumna("empleados", base, "tipo_nomina", false)).toHaveLength(9);

    let llenas = base;
    for (const clave of ["grado", "estatus", "dependencia"]) {
      llenas = alternarColumna("empleados", llenas, clave, true);
    }
    expect(llenas).toHaveLength(MAX_COLUMNAS_PDF);
    expect(alternarColumna("empleados", llenas, "sexo", true)).toEqual(llenas);
  });

  it("mueve columnas una posición sin salirse de los extremos", () => {
    const base = ["#", "codigo", "cedula", "nombres", "apellidos"];
    expect(moverColumna(base, 4, -1)).toEqual(["#", "codigo", "cedula", "apellidos", "nombres"]);
    expect(moverColumna(base, 0, -1)).toEqual(base);
    expect(moverColumna(base, 4, 1)).toEqual(base);
    expect(base).toEqual(["#", "codigo", "cedula", "nombres", "apellidos"]);
  });

  it("los esquemas exigen columnas y aceptan los defaults", () => {
    expect(
      schemaReportEmployee.safeParse({ columnas: columnasPorDefecto("empleados") }).success,
    ).toBe(true);
    expect(
      schemaReportFamily.safeParse({ columnas: columnasPorDefecto("familiares") }).success,
    ).toBe(true);
    expect(
      schemaReportLeaving.safeParse({ columnas: columnasPorDefecto("egresados") }).success,
    ).toBe(true);
    expect(
      schemaReportCode.safeParse({ columnas: columnasPorDefecto("asignaciones") }).success,
    ).toBe(true);
    expect(schemaReportEmployee.safeParse({}).success).toBe(false);
    expect(schemaReportEmployee.safeParse({ columnas: [] }).success).toBe(false);
  });
});
