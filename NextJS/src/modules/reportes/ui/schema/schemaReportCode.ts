import { z } from "zod";

import { MAX_COLUMNAS_PDF } from "../../application/catalogos/columnas-reportes";

export const schemaReportCode = z.object({
  categoria: z.string().optional(),
  agrupar_por: z.string().optional(),
  tipo_reporte: z.string().optional(),
  columnas: z
    .array(z.string())
    .min(1, "Seleccione al menos una columna para generar el PDF.")
    .max(MAX_COLUMNAS_PDF, `El PDF admite como máximo ${MAX_COLUMNAS_PDF} columnas.`),
  filtros: z
    .object({
      dependencia_id: z.number().optional(),
      general_id: z.number().optional(),
      linea_id: z.number().or(z.null()).optional(),
      coordinacion_id: z.number().or(z.null()).optional(),
      nomina_id: z.number().optional(),
      OrganismoAdscrito_id: z.number().optional(),
      grado_id: z.number().optional(),
      cargo_id: z.number().optional(),
      cargo_especifico_id: z.number().optional(),
      estatus_id: z.number().optional(),
    })
    .optional(),
});

export type SchemaReportCodeType = z.infer<typeof schemaReportCode>;
