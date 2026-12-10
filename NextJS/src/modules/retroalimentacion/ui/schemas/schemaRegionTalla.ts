import { z } from "zod";

import { CODIGO_TEXTO, CODIGO_TEXTO_MSG } from "@/shared/domain/validation";

export const schemaRegionTalla = z.object({
  codigo: z
    .string({ required_error: "Campo Obligatorio" })
    .trim()
    .min(1, { message: "Campo Obligatorio" })
    .max(10, { message: "Máximo 10 Caracteres" })
    .regex(CODIGO_TEXTO, { message: CODIGO_TEXTO_MSG }),
});

export type RegionTallaSchema = z.infer<typeof schemaRegionTalla>;
