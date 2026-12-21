"use server";
import { cookies } from "next/headers";
import { auth } from "#/auth";
import { AuthSessionExpiredError } from "./auth-errors";
import { recordarRolSesion, rolSesionRecordado } from "./sesion-rol";
import { DJANGO_API_SERVER } from "@/shared/commons/api";
import { authCookieSecure } from "@/shared/commons/auth-cookies";
import { ipDelCliente } from "@/shared/infrastructure/http/ip-cliente";
import { userAgentDelCliente } from "@/shared/infrastructure/http/user-agent";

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

function deleteAuthCookies(cookieStore: Awaited<ReturnType<typeof cookies>>) {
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
  const allCookies = cookieStore.getAll();
  for (const c of allCookies) {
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

async function throwAuthExpired(): Promise<never> {
  const cookieStore = await cookies();
  // El rol se lee antes de borrar las cookies (después ya no hay sesión que consultar).
  let rol = rolSesionRecordado();
  if (!rol) {
    try {
      rol = (await auth())?.user?.role?.nombre_rol;
    } catch {
      rol = undefined;
    }
  }
  deleteAuthCookies(cookieStore);
  throw new AuthSessionExpiredError(rol);
}

interface TokensRenovados {
  access: string;
  refresh?: string;
}

type ResultadoRefresco = TokensRenovados | null;

interface EntradaRefresco {
  promesa: Promise<ResultadoRefresco>;
  /** Tras resolverse con éxito se conserva unos segundos para peticiones que aún traen el refresh anterior. */
  expiraEn: number;
}

/** Ventana en la que una petición con el refresh recién rotado puede reutilizar la misma renovación. */
const VIGENCIA_REFRESCO_COMPARTIDO_MS = 10_000;

const CLAVE_REFRESCOS_EN_CURSO = Symbol.for("gath.refresh.en-curso");
type GlobalConRefrescos = typeof globalThis & {
  [CLAVE_REFRESCOS_EN_CURSO]?: Map<string, EntradaRefresco>;
};

function refrescosEnCurso(): Map<string, EntradaRefresco> {
  const global = globalThis as GlobalConRefrescos;
  if (!global[CLAVE_REFRESCOS_EN_CURSO]) {
    global[CLAVE_REFRESCOS_EN_CURSO] = new Map();
  }
  return global[CLAVE_REFRESCOS_EN_CURSO];
}

async function solicitarRefresco(refreshToken: string): Promise<ResultadoRefresco> {
  let refreshResponse: Response;
  try {
    refreshResponse = await fetch(`${DJANGO_API_SERVER}api/v1/identidad/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: refreshToken }),
    });
  } catch {
    // Falla de red: no es una sesión inválida y no debe borrar las cookies.
    throw new Error("No se pudo renovar la sesión por un problema de conexión. Intente de nuevo.");
  }

  if (!refreshResponse.ok) {
    // Solo un rechazo explícito del refresh (401/403) invalida la sesión.
    if (refreshResponse.status === 401 || refreshResponse.status === 403) return null;
    throw new Error(
      "El servicio de autenticación no está disponible para renovar la sesión. Intente de nuevo en unos minutos.",
    );
  }

  let refreshData: {
    data?: { tokens?: { access?: unknown; refresh?: unknown } };
    tokens?: { access?: unknown; refresh?: unknown };
  } | null = null;
  try {
    refreshData = await refreshResponse.json();
  } catch {
    // Respuesta ilegible: tampoco es motivo para cerrar la sesión.
  }
  const tokenPayload = refreshData?.data?.tokens || refreshData?.tokens;
  if (typeof tokenPayload?.access !== "string" || !tokenPayload.access) {
    throw new Error(
      "El servicio de autenticación devolvió una respuesta inválida al renovar la sesión.",
    );
  }
  return {
    access: tokenPayload.access,
    refresh:
      typeof tokenPayload.refresh === "string" && tokenPayload.refresh
        ? tokenPayload.refresh
        : undefined,
  };
}

/**
 * Varias Server Actions en paralelo pueden encontrarse con el mismo access token
 * vencido. El backend rota y blacklistea el refresh en el primer uso, así que
 * todas deben compartir una única solicitud de refresco por refresh token; si
 * cada una intentara rotarlo por su cuenta, las perdedoras borrarían la sesión.
 */
function obtenerRefrescoCompartido(refreshToken: string): Promise<ResultadoRefresco> {
  const enCurso = refrescosEnCurso();
  const existente = enCurso.get(refreshToken);
  if (existente && existente.expiraEn > Date.now()) return existente.promesa;

  const promesa = solicitarRefresco(refreshToken);
  const entrada: EntradaRefresco = { promesa, expiraEn: Number.POSITIVE_INFINITY };
  enCurso.set(refreshToken, entrada);

  const olvidar = () => {
    if (enCurso.get(refreshToken) === entrada) enCurso.delete(refreshToken);
  };
  void promesa.then((resultado) => {
    if (!resultado) {
      olvidar();
      return;
    }
    entrada.expiraEn = Date.now() + VIGENCIA_REFRESCO_COMPARTIDO_MS;
    const temporizador = setTimeout(olvidar, VIGENCIA_REFRESCO_COMPARTIDO_MS);
    temporizador.unref?.();
  }, olvidar);
  return promesa;
}

function aplicarTokensRenovados(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  tokens: TokensRenovados,
): void {
  const secure = authCookieSecure();
  cookieStore.set("dj_access", tokens.access, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    maxAge: 15 * 60,
    path: "/",
  });

  if (tokens.refresh) {
    cookieStore.set("dj_refresh", tokens.refresh, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      maxAge: 8 * 60 * 60,
      path: "/",
    });
  }
}

/**
 * Extiende la sesión renovando de verdad el access token (y rotando el refresh).
 * Si ya no existe refresh token pero el access sigue presente, conserva la sesión actual.
 */
export async function ensureValidAccessToken(): Promise<boolean> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("dj_access")?.value;
  const refreshToken = cookieStore.get("dj_refresh")?.value;
  if (!refreshToken) return Boolean(accessToken);

  const token = await refreshTokens();
  return token !== null;
}

async function getValidAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("dj_access")?.value;
  if (accessToken) return accessToken;

  return refreshTokens();
}

export async function refreshTokens(): Promise<string | null> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("dj_refresh")?.value;
  if (!refreshToken) return null;

  const tokens = await obtenerRefrescoCompartido(refreshToken);
  if (!tokens) {
    deleteAuthCookies(cookieStore);
    return null;
  }

  aplicarTokensRenovados(cookieStore, tokens);
  return tokens.access;
}

export const refreshAccessToken = refreshTokens;

async function getAuthHeaders(): Promise<Record<string, string> | null> {
  const session = await auth();
  if (!session?.user) return null;
  recordarRolSesion(session.user.role?.nombre_rol);

  const accessToken = await getValidAccessToken();
  if (!accessToken) return null;

  const cabeceras: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
  // F2-05: reenviar la IP real del visitante para el throttling y la auditoría
  // de Django (el valor lo pone el proxy de entrada; solo se toma el primero).
  const ip = await ipDelCliente();
  if (ip) cabeceras["X-Forwarded-For"] = ip;
  // La auditoría de Django registra el dispositivo del navegador, no el de node.
  const userAgent = await userAgentDelCliente();
  if (userAgent) cabeceras["User-Agent"] = userAgent;
  return cabeceras;
}

function buildApiUrl(url: string): string {
  const cleanUrl = url.startsWith("/") ? url.slice(1) : url;
  return `${DJANGO_API_SERVER}${cleanUrl}`;
}

export async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = await getAuthHeaders();
  if (!headers) await throwAuthExpired();

  const requestOptions: RequestInit = {
    ...options,
    headers: { ...options?.headers, ...headers },
  };

  const response = await fetch(buildApiUrl(url), requestOptions);

  if (response.status !== 401) {
    return response.json();
  }

  const newAccessToken = await refreshTokens();
  if (!newAccessToken) await throwAuthExpired();

  const retryOptions: RequestInit = {
    ...options,
    headers: {
      ...options?.headers,
      "Content-Type": "application/json",
      Authorization: `Bearer ${newAccessToken}`,
    },
  };

  const retryResponse = await fetch(buildApiUrl(url), retryOptions);

  return retryResponse.json();
}

export async function apiFetchFormData<T>(
  url: string,
  formData: FormData,
  method: "POST" | "PUT" | "PATCH" = "POST",
): Promise<T> {
  const headers = await getAuthHeaders();
  if (!headers) await throwAuthExpired();

  const { "Content-Type": _, ...restHeaders } = headers!;

  const requestOptions: RequestInit = {
    method,
    body: formData,
    headers: restHeaders,
  };

  const response = await fetch(buildApiUrl(url), requestOptions);

  if (response.status !== 401) {
    return response.json();
  }

  const newAccessToken = await refreshTokens();
  if (!newAccessToken) await throwAuthExpired();

  const retryOptions: RequestInit = {
    method,
    body: formData,
    headers: {
      Authorization: `Bearer ${newAccessToken}`,
    },
  };

  const retryResponse = await fetch(buildApiUrl(url), retryOptions);

  return retryResponse.json();
}

export async function apiFetchBlob(url: string, options?: RequestInit): Promise<globalThis.Blob> {
  const headers = await getAuthHeaders();
  if (!headers) await throwAuthExpired();

  const requestOptions: RequestInit = {
    ...options,
    headers: { ...options?.headers, ...headers },
  };

  const response = await fetch(buildApiUrl(url), requestOptions);

  if (response.status !== 401) {
    return response.blob();
  }

  const newAccessToken = await refreshTokens();
  if (!newAccessToken) await throwAuthExpired();

  const retryOptions: RequestInit = {
    ...options,
    headers: {
      ...options?.headers,
      "Content-Type": "application/json",
      Authorization: `Bearer ${newAccessToken}`,
    },
  };

  const retryResponse = await fetch(buildApiUrl(url), retryOptions);

  return retryResponse.blob();
}
