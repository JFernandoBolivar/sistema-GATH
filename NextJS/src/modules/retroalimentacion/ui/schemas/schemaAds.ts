import z from "zod";

import { TEXTO_INSTITUCIONAL, TEXTO_INSTITUCIONAL_MSG } from "@/shared/domain/validation";

const nombreOrganismo = z
  .string({ required_error: "Este Campo Es Requerido" })
  .trim()
  .min(2, { message: "Mínimo 2 Caracteres" })
  .max(50, { message: "Máximo 50 Caracteres" })
  .regex(TEXTO_INSTITUCIONAL, { message: TEXTO_INSTITUCIONAL_MSG })
    .refine((valor) => /\p{L}/u.test(valor), { message: "Debe incluir al menos una letra" });

export const schemaAds = z.object({
  Organismoadscrito: nombreOrganismo,
});

export const schemaAdsUpdate = z.object({
  id: z.coerce
    .number()
    .min(1, { message: "Debe Seleccionar Un Organismo Adscrito" }),
  Organismoadscrito: nombreOrganismo,
});

export type AdsType = z.infer<typeof schemaAds>;
export type AdsUpdateType = z.infer<typeof schemaAdsUpdate>;
