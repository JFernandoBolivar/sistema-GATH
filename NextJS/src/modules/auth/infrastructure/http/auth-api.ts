/**
 * Llamadas HTTP del módulo auth (paso 9 del checklist §II.8). Único punto donde
 * se define la ruta del login — ninguna otra capa hardcodea endpoints.
 *
 * F3.7: `authorize()` en `auth.config.ts` es el único ejecutor HTTP de login.
 * Este módulo se mantiene para consumo directo desde la capa de infraestructura
 * (repo-auth-api) cuando se necesite llamar al login sin pasar por NextAuth.
 */
import { cookies } from "next/headers";
import { apiClient } from "@/shared/infrastructure/http/fetcher-api";
import type { ApiResponse } from "@/shared/types/api-response";
import type { SesionBackendPayload } from "../mappers/mapper-sesion";

export const AUTH_LOGIN_PATH = "api/v1/identidad/auth/login/";
export const AUTH_LOGOUT_PATH = "api/v1/identidad/auth/logout/";
export const AUTH_CAMBIAR_PASSWORD_PATH = "api/v1/identidad/auth/cambiar-password/";
export const AUTH_SOLICITAR_RECUPERACION_PATH = "api/v1/identidad/auth/solicitar-recuperacion/";
export const AUTH_RESTABLECER_PASSWORD_PATH = "api/v1/identidad/auth/restablecer-password/";

/** POST al endpoint de autenticación; devuelve el `data` del sobre C-1. */
export async function postLogin(credenciales: {
  usuario: string;
  password: string;
}): Promise<SesionBackendPayload> {
  const envelope = await apiClient.post<ApiResponse<SesionBackendPayload>>(AUTH_LOGIN_PATH, {
    usuario: credenciales.usuario.trim(),
    correo: credenciales.usuario.trim(),
    cedula: credenciales.usuario.trim(),
    password: credenciales.password,
  });
  return envelope.data;
}

/**
 * POST al endpoint de logout. Envía el refresh token actual en el cuerpo
 * (además de viajar sin Authorization para no disparar una renovación previa)
 * y el backend lo blacklistea antes de limpiar sus cookies. Así el logout local
 * revoca el refresh aunque el access token ya haya expirado.
 */
export async function postLogout(): Promise<void> {
  let refreshToken: string | undefined;
  try {
    refreshToken = (await cookies()).get("dj_refresh")?.value;
  } catch {
    refreshToken = undefined;
  }
  await apiClient.post<ApiResponse<null>>(
    AUTH_LOGOUT_PATH,
    refreshToken ? { refresh: refreshToken } : {},
    { skipAuth: true },
  );
}

/** POST al endpoint de cambio de contraseña; devuelve el mensaje del backend. */
export async function postCambiarPassword(input: {
  passwordActual: string;
  passwordNuevo: string;
}): Promise<string> {
  const envelope = await apiClient.post<ApiResponse<null>>(AUTH_CAMBIAR_PASSWORD_PATH, {
    password_actual: input.passwordActual,
    password_nuevo: input.passwordNuevo,
  });
  return envelope.message;
}

/**
 * POST al endpoint de solicitud de recuperación de contraseña (público, con skipAuth).
 * `frontendUrl` es el origen real de la petición (proxy/túnel incluidos): el
 * backend lo usa para armar el enlace del correo.
 */
export async function postSolicitarRecuperacion(
  identificador: string,
  frontendUrl: string,
): Promise<string> {
  if (!frontendUrl) {
    throw new Error("No se pudo determinar la dirección del sitio para el enlace de recuperación.");
  }

  const envelope = await apiClient.post<ApiResponse<null>>(
    AUTH_SOLICITAR_RECUPERACION_PATH,
    { identificador, frontend_url: frontendUrl },
    { skipAuth: true },
  );
  return envelope.message;
}

/** POST al endpoint de restablecimiento de contraseña (público, con skipAuth). */
export async function postRestablecerPassword(input: {
  token: string;
  passwordNuevo: string;
  passwordConfirmacion: string;
}): Promise<string> {
  const envelope = await apiClient.post<ApiResponse<null>>(
    AUTH_RESTABLECER_PASSWORD_PATH,
    {
      token: input.token,
      password_nuevo: input.passwordNuevo,
      password_confirmacion: input.passwordConfirmacion,
    },
    { skipAuth: true },
  );
  return envelope.message;
}
