"use server";

/**
 * Server Actions del módulo auth (paso 11 del checklist §II.8).
 * F3.7: `loginAction` invoca `signIn("credentials")` — authorize() será el
 * único ejecutor HTTP y fijador de cookies dj_access/dj_refresh (ALTA-03, C-2).
 *
 * Zero-trust: revalida la entrada con el mismo schema del formulario antes de
 * tocar el caso de uso. Captura errores y llama `handleSessionExpired` (R7) y
 * registra la auditoría en `logs/frontend/audit_frontend.txt` (D-04/C-5).
 *
 * `cerrarSesionAction`/`cambiarPasswordAction`/`limpiarCookiesAuthAction`
 * cierran el hallazgo #1 de AUDITORIA_COMPLETITUD_ONION_2026-09-12.md: el
 * ciclo de vida completo de la sesión vivía en `NextJS/actions/auth-actions.ts`
 * (raíz, sin capas Onion) pese a que la arquitectura nueva (`app-nav.tsx`,
 * `inicio/page.tsx`, `error.tsx`/`global-error.tsx`) ya dependía de él.
 */
import { cookies, headers } from "next/headers";
import type { ZodError } from "zod";
import { authCookieSecure } from "@/shared/commons/auth-cookies";
import { origenDeCabeceras } from "@/shared/lib/origen-peticion";
import { generateTraceId } from "@/shared/infrastructure/logging/trace-context";
import { logAudit } from "@/shared/infrastructure/logging/logger-server";
import { errorDeAccion, handleSessionExpired } from "@/shared/infrastructure/http/errors";
import { ensureValidAccessToken } from "@/lib/api-client";
import { ROL_POSTULANTE, rutaTrasSesionTerminada } from "@/modules/postulacion/domain/acceso-ruta";
import { auth, signIn, signOut } from "#/auth";
import { AuthError } from "next-auth";
import { loginFormSchema, type LoginFormType } from "../../ui/schema/schema-login";
import {
  cambiarPasswordFormSchema,
  type CambiarPasswordFormType,
} from "../../ui/schema/schema-cambiar-password";
import {
  solicitarRecuperacionSchema,
  type SolicitarRecuperacionFormType,
  restablecerPasswordSchema,
  type RestablecerPasswordFormType,
} from "../../ui/schema/schema-recuperar-password";
import { cambiarPassword } from "../../application/use-cases/cambiar-password";
import { solicitarRecuperacion } from "../../application/use-cases/solicitar-recuperacion";
import { restablecerPassword } from "../../application/use-cases/restablecer-password";
import { cerrarSesion } from "../../application/use-cases/cerrar-sesion";
import { repoAutenticacionApi } from "../repositories/repo-auth-api";

const MENSAJE_PASSWORD_INICIAL_VENCIDA =
  "Su contraseña inicial venció. Use ¿Olvidó su contraseña? o pida a RRHH restablecer el acceso.";

const MENSAJE_CUENTA_BLOQUEADA =
  "Su cuenta está bloqueada temporalmente por varios intentos fallidos. Espere unos minutos e intente de nuevo, o use ¿Olvidó su contraseña?";
// Fallo del backend (5xx/red): no se debe culpar a las credenciales.
const MENSAJE_SERVICIO_NO_DISPONIBLE =
  "El servicio de autenticación no está disponible en este momento. Intente de nuevo en unos minutos.";
// Genérico a propósito: no dice si falló el correo o la contraseña (no ayuda a adivinar cuentas).
const MENSAJE_CREDENCIALES = "Correo o contraseña incorrectos.";

/** Convierte los issues de Zod en `{ campo: ["mensaje"] }` para el formulario. */
function erroresDeZod(error: ZodError): Record<string, string[]> {
  const salida: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const ruta = issue.path.join(".");
    if (!ruta) continue;
    (salida[ruta] ??= []).push(issue.message);
  }
  return salida;
}

/** Mensaje para la pantalla según el código de error de NextAuth. */
function mensajeDeFallo(codigo: string | undefined): string {
  if (codigo === "password_inicial_vencida") return MENSAJE_PASSWORD_INICIAL_VENCIDA;
  if (codigo === "cuenta_bloqueada") return MENSAJE_CUENTA_BLOQUEADA;
  if (codigo === "servicio_no_disponible") return MENSAJE_SERVICIO_NO_DISPONIBLE;
  return MENSAJE_CREDENCIALES;
}

export type LoginActionResult = { success: string } | { error: string };

export async function loginAction(rawData: LoginFormType): Promise<LoginActionResult> {
  const validation = loginFormSchema.safeParse(rawData);
  if (!validation.success) {
    return { error: "Credenciales inválidas. Revise los datos ingresados." };
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();

  try {
    const result = await signIn("credentials", {
      email: validation.data.usuario,
      password: validation.data.password,
      redirect: false,
    });

    if (result?.error) {
      await logAudit({
        traceId,
        action: "loginAction",
        status: "FAILED",
        durationMs: Date.now() - startedAt,
      });
      return { error: mensajeDeFallo((result as { code?: string }).code) };
    }

    await logAudit({
      traceId,
      action: "loginAction",
      status: "SUCCESS",
      durationMs: Date.now() - startedAt,
    });
    return { success: "Inicio de sesión exitoso" };
  } catch (error) {
    await logAudit({
      traceId,
      action: "loginAction",
      status: "FAILED",
      durationMs: Date.now() - startedAt,
    });
    handleSessionExpired(error);

    if (error instanceof AuthError) {
      return { error: mensajeDeFallo((error as { code?: string }).code) };
    }
    return { error: "No fue posible iniciar sesión. Intente de nuevo." };
  }
}

/**
 * Nombres de cookies de sesión de NextAuth/Auth.js a limpiar junto con
 * `dj_access`/`dj_refresh` (mismos nombres que el legado que reemplaza:
 * `NextJS/actions/auth-actions.ts`, para no cambiar el contrato de cookies).
 */
const AUTH_COOKIE_PREFIXES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "authjs.csrf-token",
  "__Secure-authjs.csrf-token",
  "authjs.callback-url",
  "__Secure-authjs.callback-url",
];

async function limpiarCookiesSesion(): Promise<void> {
  const cookieStore = await cookies();
  const secure = authCookieSecure();
  cookieStore.set("dj_access", "", {
    maxAge: 0,
    path: "/",
    secure,
    httpOnly: true,
    sameSite: "lax",
  });
  cookieStore.set("dj_refresh", "", {
    maxAge: 0,
    path: "/",
    secure,
    httpOnly: true,
    sameSite: "lax",
  });
  for (const c of cookieStore.getAll()) {
    if (AUTH_COOKIE_PREFIXES.some((prefix) => c.name.startsWith(prefix))) {
      cookieStore.set(c.name, "", {
        maxAge: 0,
        path: "/",
        secure: secure || c.name.startsWith("__Secure-"),
        httpOnly: true,
        sameSite: "lax",
      });
    }
  }
}

/**
 * Cierra la sesión: invalida el refresh en el backend (best-effort, ver
 * `repo-auth-api.ts`), limpia cookies `dj_*`/NextAuth y hace `signOut()`.
 * Nunca lanza — el logout local siempre debe completarse aunque el backend
 * no responda.
 */
export async function cerrarSesionAction(): Promise<{ success: true }> {
  const traceId = generateTraceId();
  const startedAt = Date.now();

  await cerrarSesion(repoAutenticacionApi);
  await limpiarCookiesSesion();
  await signOut({ redirect: false });

  await logAudit({
    traceId,
    action: "cerrarSesionAction",
    status: "SUCCESS",
    durationMs: Date.now() - startedAt,
  });
  return { success: true };
}

/**
 * Limpia únicamente las cookies de sesión, sin llamar al backend ni a
 * `signOut()`. Pensada para los error boundaries globales (`error.tsx`,
 * `global-error.tsx`): la app ya está en un estado inconsistente, así que se
 * evita cualquier llamada de red adicional.
 */
export async function limpiarCookiesAuthAction(): Promise<{ success: true; destino: string }> {
  // El rol se lee antes de borrar las cookies: un postulante vuelve a su acceso y un empleado, al login.
  let rol: string | undefined;
  try {
    rol = (await auth())?.user?.role?.nombre_rol;
  } catch {
    rol = undefined;
  }
  await limpiarCookiesSesion();
  return { success: true, destino: rutaTrasSesionTerminada(rol) };
}

/**
 * Extiende la sesión activa revalidando y renovando el access token (C-2).
 * Invocada por AuthController cuando el usuario presiona 'Permanecer en la sesión'.
 */
export type ExtenderSesionResult =
  { success: true } | { success: false; message: string; reintentable?: boolean };

export async function extenderSesionAction(): Promise<ExtenderSesionResult> {
  try {
    const sesion = await auth();
    if (!sesion?.user) {
      return { success: false, message: "Tu sesión expiró. Inicia sesión nuevamente." };
    }
    // La sesión del postulante no usa cookies dj_* ni token renovable: su vigencia
    // la fija el token de Django (expiraEl). Si sigue vigente, el aviso de
    // inactividad simplemente se cierra y se reinicia el temporizador local.
    if (sesion.user.role?.nombre_rol === ROL_POSTULANTE) {
      const expiraEl = sesion.user.sesionPostulante?.expiraEl;
      if (typeof expiraEl === "number" && expiraEl * 1000 > Date.now()) {
        return { success: true };
      }
      return { success: false, message: "Tu sesión expiró. Ingresa nuevamente." };
    }

    const ok = await ensureValidAccessToken();
    if (!ok) {
      return { success: false, message: "Tu sesión expiró. Inicia sesión nuevamente." };
    }
    return { success: true };
  } catch (error) {
    return {
      success: false,
      reintentable: true,
      message:
        error instanceof Error && error.message
          ? error.message
          : "No se pudo extender la sesión. Intente de nuevo.",
    };
  }
}

export const extendSessionAction = extenderSesionAction;

export type CambiarPasswordActionResult =
  | { success: true; message: string }
  | { success: false; message: string; errores?: Record<string, string[]> };

export async function cambiarPasswordAction(
  rawData: CambiarPasswordFormType,
): Promise<CambiarPasswordActionResult> {
  const validation = cambiarPasswordFormSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      success: false,
      message: "Datos inválidos. Revise los campos marcados en rojo.",
      errores: erroresDeZod(validation.error),
    };
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();

  try {
    const message = await cambiarPassword(repoAutenticacionApi, {
      passwordActual: validation.data.current_password,
      passwordNuevo: validation.data.new_password,
    });
    // El cambio de contraseña incrementa `permisos_version` y revoca el token
    // vigente. Renovamos la sesión con la contraseña nueva para no expulsar al
    // usuario a los pocos segundos (L-LOGIN / sesión).
    const sesion = await auth();
    if (sesion?.user?.email) {
      await signIn("credentials", {
        email: sesion.user.email,
        password: validation.data.new_password,
        redirect: false,
      });
    }
    await logAudit({
      traceId,
      action: "cambiarPasswordAction",
      status: "SUCCESS",
      durationMs: Date.now() - startedAt,
    });
    return { success: true, message };
  } catch (error) {
    await logAudit({
      traceId,
      action: "cambiarPasswordAction",
      status: "FAILED",
      durationMs: Date.now() - startedAt,
    });
    handleSessionExpired(error);
    const fallo = errorDeAccion(error, "No fue posible cambiar la contraseña.");
    return { success: false, message: fallo.error, errores: fallo.errores };
  }
}

export type RecuperacionActionResult =
  | { success: true; message: string }
  | { success: false; message: string; errores?: Record<string, string[]> };

/**
 * Solicita el envío de instrucciones para restablecer contraseña al correo institucional.
 */
export async function solicitarRecuperacionAction(
  rawData: SolicitarRecuperacionFormType,
): Promise<RecuperacionActionResult> {
  const validation = solicitarRecuperacionSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      success: false,
      message: "Identificador inválido. Ingrese su cédula o correo institucional.",
      errores: erroresDeZod(validation.error),
    };
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();

  try {
    const cabeceras = await headers();
    const origen = origenDeCabeceras(cabeceras);
    const message = await solicitarRecuperacion(
      repoAutenticacionApi,
      validation.data.identificador,
      origen ?? "",
    );
    await logAudit({
      traceId,
      action: "solicitarRecuperacionAction",
      status: "SUCCESS",
      durationMs: Date.now() - startedAt,
    });
    return { success: true, message };
  } catch (error) {
    await logAudit({
      traceId,
      action: "solicitarRecuperacionAction",
      status: "FAILED",
      durationMs: Date.now() - startedAt,
    });
    const fallo = errorDeAccion(error, "No fue posible procesar la solicitud.");
    return { success: false, message: fallo.error, errores: fallo.errores };
  }
}

/**
 * Restablece la contraseña utilizando el token temporal recibido por correo institucional.
 */
export async function restablecerPasswordAction(
  rawData: RestablecerPasswordFormType,
): Promise<RecuperacionActionResult> {
  const validation = restablecerPasswordSchema.safeParse(rawData);
  if (!validation.success) {
    const errorMsg =
      validation.error.issues[0]?.message ?? "Datos inválidos para restablecer la contraseña.";
    return {
      success: false,
      message: errorMsg,
      errores: erroresDeZod(validation.error),
    };
  }

  const traceId = generateTraceId();
  const startedAt = Date.now();

  try {
    const message = await restablecerPassword(repoAutenticacionApi, validation.data);
    await logAudit({
      traceId,
      action: "restablecerPasswordAction",
      status: "SUCCESS",
      durationMs: Date.now() - startedAt,
    });
    return { success: true, message };
  } catch (error) {
    await logAudit({
      traceId,
      action: "restablecerPasswordAction",
      status: "FAILED",
      durationMs: Date.now() - startedAt,
    });
    const fallo = errorDeAccion(error, "El token es inválido o ha expirado.");
    return { success: false, message: fallo.error, errores: fallo.errores };
  }
}
