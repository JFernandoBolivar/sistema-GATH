import { z } from "zod";

import { CLAVES_DIMENSION } from "../../application/catalogos/dimensiones-reporte";

/**
 * Filtros del panel gráfico. Las claves son las del registro de campos del
 * backend (`filtros_permitidos` de la categoría `empleados`); el backend
 * vuelve a validarlas y rechaza con 400 cualquier clave desconocida.
 */
const idOpcional = z.preprocess(
  (valor) => (valor === "" || valor === null ? undefined : valor),
  z.coerce.number().int().positive().optional(),
);

const edadOpcional = z.preprocess(
  (valor) => (valor === "" || valor === null ? undefined : valor),
  z.coerce.number().int().min(18, "La edad debe estar entre 18 y 100.").max(100, "La edad debe estar entre 18 y 100.").optional(),
);

const apnOpcional = z.preprocess(
  (valor) => (valor === "" || valor === null ? undefined : valor),
  z.coerce.number().int().min(0, "La antigüedad debe estar entre 0 y 60 años.").max(60, "La antigüedad debe estar entre 0 y 60 años.").optional(),
);

const fechaOpcional = z.preprocess(
  (valor) => (valor === "" || valor === null ? undefined : valor),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha debe tener formato AAAA-MM-DD")
    .optional(),
);

export const filtrosGraficoSchema = z.object({
  dependencia_id: idOpcional,
  direccion_general_id: idOpcional,
  direccion_linea_id: idOpcional,
  coordinacion_id: idOpcional,
  OrganismoAdscrito_id: idOpcional,
  cargo_id: idOpcional,
  cargo_especifico_id: idOpcional,
  grado_id: idOpcional,
  nomina_id: idOpcional,
  estatus_id: idOpcional,
  sexo_id: idOpcional,
  estado_civil_id: idOpcional,
  discapacidad_id: idOpcional,
  grupo_sanguineo_id: idOpcional,
  patologia_id: idOpcional,
  nivel_academico_id: idOpcional,
  carrera_id: idOpcional,
  mencion_id: idOpcional,
  capacitacion_id: idOpcional,
  procedencia_id: idOpcional,
  grupo_id: idOpcional,
  region_id: idOpcional,
  estado_id: idOpcional,
  municipio_id: idOpcional,
  parroquia_id: idOpcional,
  condicion_vivienda_id: idOpcional,
  pais_id: idOpcional,
  edad_min: edadOpcional,
  edad_max: edadOpcional,
  apn_min: apnOpcional,
  apn_max: apnOpcional,
  fecha_ingreso_Desde: fechaOpcional,
  fecha_ingreso_Hasta: fechaOpcional,
}).superRefine((filtros, ctx) => {
  if (
    filtros.edad_min !== undefined &&
    filtros.edad_max !== undefined &&
    filtros.edad_min > filtros.edad_max
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["edad_min"],
      message: "La edad mínima no puede superar la máxima.",
    });
  }
  if (
    filtros.apn_min !== undefined &&
    filtros.apn_max !== undefined &&
    filtros.apn_min > filtros.apn_max
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["apn_min"],
      message: "La antigüedad mínima no puede superar la máxima.",
    });
  }
  if (
    filtros.fecha_ingreso_Desde &&
    filtros.fecha_ingreso_Hasta &&
    filtros.fecha_ingreso_Desde > filtros.fecha_ingreso_Hasta
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["fecha_ingreso_Desde"],
      message: "La fecha inicial no puede ser posterior a la final.",
    });
  }
});

export type FiltrosGraficoTipo = z.infer<typeof filtrosGraficoSchema>;

export const entradaReporteGraficoSchema = z.object({
  condicion: z.enum(["activo", "pasivo"]),
  agruparPor: z.enum(CLAVES_DIMENSION),
  filtros: filtrosGraficoSchema.optional(),
});

export type EntradaReporteGraficoTipo = z.infer<typeof entradaReporteGraficoSchema>;
