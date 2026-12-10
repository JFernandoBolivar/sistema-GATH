"use server";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { errorDeAccion, handleSessionExpired } from "@/shared/infrastructure/http/errors";
import type {
  BorradorRegistroDTO,
  TipoRegistro,
} from "../../application/dtos/borrador-registro-dto";
import { borradorRegistroApi } from "../http/borrador-registro-api";

export type ResultadoBorrador<T> =
  | { ok: true; mensaje: string; datos: T }
  | { ok: false; mensaje: string; errores?: Record<string, string[]> };

const tipoSchema = z.enum(["ACTIVO", "PASIVO"]);
const guardarSchema = z.object({
  paso: z.number().int().min(0).max(20),
  datos: z.record(z.string(), z.unknown()),
  tipoNominaId: z.number().int().nullable().optional(),
  motivoId: z.number().int().nullable().optional(),
  fechaVigencia: z.string().nullable().optional(),
  version: z.number().int().min(1).optional(),
});

function tipoValidado(tipo: string): TipoRegistro {
  const resultado = tipoSchema.safeParse(tipo);
  if (!resultado.success) throw new Error("El tipo de registro no es válido.");
  return resultado.data;
}

export async function obtenerBorradorRegistroAction(
  tipo: string,
): Promise<ResultadoBorrador<BorradorRegistroDTO | null>> {
  try {
    const respuesta = await borradorRegistroApi.obtener(tipoValidado(tipo));
    return { ok: true, mensaje: "", datos: respuesta.data };
  } catch (error) {
    unstable_rethrow(error);
    handleSessionExpired(error);
    const fallo = errorDeAccion(error, "No se pudo recuperar el borrador.");
    return { ok: false, mensaje: fallo.error, errores: fallo.errores };
  }
}

export async function guardarBorradorRegistroAction(
  tipo: string,
  datos: z.infer<typeof guardarSchema>,
): Promise<ResultadoBorrador<BorradorRegistroDTO>> {
  const validacion = guardarSchema.safeParse(datos);
  if (!validacion.success) {
    return { ok: false, mensaje: "Los datos del borrador no son válidos." };
  }
  try {
    const respuesta = await borradorRegistroApi.guardar(
      tipoValidado(tipo),
      validacion.data,
    );
    return { ok: true, mensaje: "Borrador guardado.", datos: respuesta.data };
  } catch (error) {
    unstable_rethrow(error);
    handleSessionExpired(error);
    const fallo = errorDeAccion(error, "No se pudo guardar el borrador.");
    return { ok: false, mensaje: fallo.error, errores: fallo.errores };
  }
}

export async function descartarBorradorRegistroAction(
  tipo: string,
): Promise<ResultadoBorrador<{ descartado: boolean }>> {
  try {
    const respuesta = await borradorRegistroApi.descartar(tipoValidado(tipo));
    return { ok: true, mensaje: "", datos: respuesta.data };
  } catch (error) {
    unstable_rethrow(error);
    handleSessionExpired(error);
    const fallo = errorDeAccion(error, "No se pudo descartar el borrador.");
    return { ok: false, mensaje: fallo.error, errores: fallo.errores };
  }
}
