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

const numeroOpcional = z.preprocess(
  (valor) => (valor === "" || valor === null ? undefined : valor),
  z.coerce.number().min(0).optional(),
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
  edad_min: numeroOpcional,
  edad_max: numeroOpcional,
  apn_min: numeroOpcional,
  apn_max: numeroOpcional,
  fecha_ingreso_Desde: fechaOpcional,
  fecha_ingreso_Hasta: fechaOpcional,
});

export type FiltrosGraficoTipo = z.infer<typeof filtrosGraficoSchema>;

export const entradaReporteGraficoSchema = z.object({
  condicion: z.enum(["activo", "pasivo"]),
  agruparPor: z.enum(CLAVES_DIMENSION),
  filtros: filtrosGraficoSchema.optional(),
});

export type EntradaReporteGraficoTipo = z.infer<typeof entradaReporteGraficoSchema>;
