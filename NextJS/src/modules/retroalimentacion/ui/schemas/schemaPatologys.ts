import z from "zod";

import { TEXTO_MEDICO, TEXTO_MEDICO_MSG } from "@/shared/domain/validation";

export const schemaPatologys = z.object({
  patologia: z
    .string({
      required_error: "Campo Requerido",
    })
    .trim()
    .min(2, {
      message: "Mínimo 2 Caracteres",
    })
    .max(100, {
      message: "Máximo 100 Caracteres",
    })
    .regex(TEXTO_MEDICO, { message: TEXTO_MEDICO_MSG })
    .refine((valor) => /\p{L}/u.test(valor), { message: "Debe incluir al menos una letra" }),
  categoria_id: z.coerce.number().min(1, {
    message: "Debe Seleccionar al menos una categoría",
  }),
});

export type PatologySchema = z.infer<typeof schemaPatologys>;
