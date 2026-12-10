import z from "zod";

import { TEXTO_INSTITUCIONAL, TEXTO_INSTITUCIONAL_MSG } from "@/shared/domain/validation";

export const schemaCategory = z.object({
  nombre_categoria: z
    .string({ required_error: "Campo Obligatorio" })
    .trim()
    .min(2, { message: "Mínimo 2 Caracteres" })
    .max(100, { message: "Máximo 100 Caracteres" })
    .regex(TEXTO_INSTITUCIONAL, { message: TEXTO_INSTITUCIONAL_MSG })
    .refine((valor) => /\p{L}/u.test(valor), { message: "Debe incluir al menos una letra" }),
});

export type CategoryGroup = z.infer<typeof schemaCategory>;
