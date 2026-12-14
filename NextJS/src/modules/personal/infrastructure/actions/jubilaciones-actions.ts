"use server";

/**
 * Server Actions del panel de jubilaciones. Revalidan en el servidor y traducen
 * los errores del API a mensajes para la interfaz.
 */
import { generateTraceId } from "@/shared/infrastructure/logging/trace-context";
import { logAudit } from "@/shared/infrastructure/logging/logger-server";
import { errorDeAccion, handleSessionExpired } from "@/shared/infrastructure/http/errors";
import type {
  FiltrosJubilaciones,
  JubilacionItem,
  PaginaJubilaciones,
} from "../../domain/entities/jubilacion";
import { jubilacionesApi } from "../http/jubilaciones-api";

export type ResultadoJubilaciones<T> =
  | { ok: true; datos: T }
  | { ok: false; mensaje: string };

async function ejecutar<T>(
  nombre: string,
  mensajeError: string,
  fn: () => Promise<T>,
): Promise<ResultadoJubilaciones<T>> {
  const traceId = generateTraceId();
  const inicio = Date.now();
  try {
    const datos = await fn();
    await logAudit({ traceId, action: nombre, status: "SUCCESS", durationMs: Date.now() - inicio });
    return { ok: true, datos };
  } catch (error) {
    await logAudit({ traceId, action: nombre, status: "FAILED", durationMs: Date.now() - inicio });
    handleSessionExpired(error);
    return { ok: false, mensaje: errorDeAccion(error, mensajeError).error };
  }
}

export async function listarJubilacionesAction(
  filtros: FiltrosJubilaciones = {},
): Promise<ResultadoJubilaciones<PaginaJubilaciones>> {
  return ejecutar("listarJubilacionesAction", "No se pudo cargar la evaluación de jubilaciones.", async () => {
    const respuesta = await jubilacionesApi.listar(filtros);
    return respuesta.data;
  });
}

export async function accionJubilacionAction(
  cedula: string,
  accion: "atender" | "descartar" | "reabrir",
  motivo = "",
): Promise<ResultadoJubilaciones<JubilacionItem>> {
  return ejecutar(`accionJubilacionAction:${accion}`, "No se pudo actualizar la alerta.", async () => {
    const respuesta = await jubilacionesApi.accion(cedula, accion, motivo);
    return respuesta.data;
  });
}

export async function exportarJubilacionesAction(
  filtros: FiltrosJubilaciones = {},
): Promise<ResultadoJubilaciones<{ nombre: string; contenidoBase64: string }>> {
  return ejecutar("exportarJubilacionesAction", "No se pudo generar el archivo.", async () => {
    const blob = await jubilacionesApi.exportar(filtros);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { nombre: "jubilaciones.xlsx", contenidoBase64: Buffer.from(bytes).toString("base64") };
  });
}
