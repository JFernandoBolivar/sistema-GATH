import { z } from "zod";

import { CODIGO_TEXTO, CODIGO_TEXTO_MSG } from "@/shared/domain/validation";

export const schemaTalla = z.object({
  valor: z
    .string({ required_error: "Campo Obligatorio" })
    .trim()
    .min(1, { message: "Campo Obligatorio" })
    .max(10, { message: "Máximo 10 Caracteres" })
    .regex(CODIGO_TEXTO, { message: CODIGO_TEXTO_MSG }),
  tipo_prenda: z.coerce.number().min(1, {
    message: "Debe Seleccionar Un Tipo De Prenda",
  }),
  region: z.coerce.number().min(1, {
    message: "Debe Seleccionar Una Región",
  }),
});

export type TallaSchema = z.infer<typeof schemaTalla>;
