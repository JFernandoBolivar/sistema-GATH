import { describe, expect, it, vi, beforeEach } from "vitest";

const cookieStoreMap = new Map<string, { value: string; options?: Record<string, unknown> }>();
const mockCookieStore = {
  get: vi.fn((name: string) => {
    const entry = cookieStoreMap.get(name);
    return entry ? { name, value: entry.value } : undefined;
  }),
  set: vi.fn((name: string, value: string, options?: Record<string, unknown>) => {
    cookieStoreMap.set(name, { value, options });
  }),
  getAll: vi.fn(() => {
    return Array.from(cookieStoreMap.entries()).map(([name, entry]) => ({
      name,
      value: entry.value,
    }));
  }),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockImplementation(async () => mockCookieStore),
  headers: vi.fn().mockImplementation(async () => new Headers({ host: "localhost:3001" })),
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

const mockSignOut = vi.fn().mockResolvedValue(undefined);
const mockSignIn = vi.fn().mockResolvedValue(undefined);
const mockAuth = vi.fn().mockResolvedValue({ user: { email: "ana@conatel.gob.ve" } });
const mockCambiarPassword = vi.fn().mockResolvedValue("Contraseña actualizada.");

vi.mock("#/auth", () => ({
  signIn: (...args: unknown[]) => mockSignIn(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
  auth: (...args: unknown[]) => mockAuth(...args),
}));

vi.mock("../../application/use-cases/cambiar-password", () => ({
  cambiarPassword: (...args: unknown[]) => mockCambiarPassword(...args),
}));

const mockEnsureValidAccessToken = vi.fn();
vi.mock("@/lib/api-client", () => ({
  ensureValidAccessToken: () => mockEnsureValidAccessToken(),
}));

vi.mock("@/shared/infrastructure/logging/logger-server", () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../application/use-cases/cerrar-sesion", () => ({
  cerrarSesion: vi.fn().mockResolvedValue(undefined),
}));

const mockSolicitarRecuperacion = vi.fn().mockResolvedValue("Instrucciones enviadas.");
vi.mock("../../application/use-cases/solicitar-recuperacion", () => ({
  solicitarRecuperacion: (...args: unknown[]) => mockSolicitarRecuperacion(...args),
}));

import { headers } from "next/headers";

import {
  extenderSesionAction,
  cerrarSesionAction,
  limpiarCookiesAuthAction,
  cambiarPasswordAction,
  loginAction,
  solicitarRecuperacionAction,
} from "./auth-actions";

describe("auth-actions (Ciclo de vida de sesión y extensión de tokens)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieStoreMap.clear();
  });

  it("extenderSesionAction retorna { success: true } cuando ensureValidAccessToken tiene éxito", async () => {
    mockEnsureValidAccessToken.mockResolvedValue(true);

    const result = await extenderSesionAction();
    expect(result).toEqual({ success: true });
    expect(mockEnsureValidAccessToken).toHaveBeenCalledTimes(1);
  });

  it("extenderSesionAction mantiene la sesión del postulante vigente sin tocar tokens dj_*", async () => {
    mockAuth.mockResolvedValueOnce({
      user: {
        role: { nombre_rol: "POSTULANTE" },
        sesionPostulante: { expiraEl: Math.floor(Date.now() / 1000) + 3600 },
      },
    });

    const result = await extenderSesionAction();
    expect(result).toEqual({ success: true });
    expect(mockEnsureValidAccessToken).not.toHaveBeenCalled();
  });

  it("extenderSesionAction rechaza una sesión de postulante ya vencida", async () => {
    mockAuth.mockResolvedValueOnce({
      user: {
        role: { nombre_rol: "POSTULANTE" },
        sesionPostulante: { expiraEl: Math.floor(Date.now() / 1000) - 1 },
      },
    });

    const result = await extenderSesionAction();
    expect(result).toEqual({
      success: false,
      message: "Tu sesión expiró. Ingresa nuevamente.",
    });
    expect(mockEnsureValidAccessToken).not.toHaveBeenCalled();
  });

  it("extenderSesionAction retorna { success: false } cuando ensureValidAccessToken falla", async () => {
    mockEnsureValidAccessToken.mockResolvedValue(false);

    const result = await extenderSesionAction();
    expect(result).toEqual({
      success: false,
      message: "Tu sesión expiró. Inicia sesión nuevamente.",
    });
  });

  it("extenderSesionAction marca como reintentable un fallo temporal de red", async () => {
    mockEnsureValidAccessToken.mockRejectedValue(new Error("Sin conexión con el servidor."));

    const result = await extenderSesionAction();
    expect(result).toEqual({
      success: false,
      reintentable: true,
      message: "Sin conexión con el servidor.",
    });
  });

  it("cerrarSesionAction limpia cookies dj_*, cookies NextAuth y llama signOut", async () => {
    cookieStoreMap.set("dj_access", { value: "token" });
    cookieStoreMap.set("dj_refresh", { value: "refresh" });
    cookieStoreMap.set("authjs.session-token", { value: "session-xyz" });

    const res = await cerrarSesionAction();

    expect(res).toEqual({ success: true });
    expect(mockSignOut).toHaveBeenCalledWith({ redirect: false });
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      "dj_access",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      "dj_refresh",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
  });

  it("limpiarCookiesAuthAction elimina cookies sin llamar a signOut", async () => {
    cookieStoreMap.set("dj_access", { value: "token" });
    cookieStoreMap.set("next-auth.session-token", { value: "token" });

    const res = await limpiarCookiesAuthAction();

    expect(res).toEqual({ success: true, destino: "/login" });
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      "dj_access",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
  });

  it("solicitarRecuperacionAction usa el origen real de la petición", async () => {
    vi.mocked(headers).mockResolvedValueOnce(
      new Headers({
        host: "localhost:3001",
        "x-forwarded-host": "gath.ejemplo.gob.ve",
        "x-forwarded-proto": "https",
      }),
    );

    const res = await solicitarRecuperacionAction({ identificador: "V-12345678" });

    expect(res.success).toBe(true);
    expect(mockSolicitarRecuperacion).toHaveBeenCalledWith(
      expect.anything(),
      "V-12345678",
      "https://gath.ejemplo.gob.ve",
    );
  });

  it("cambiarPasswordAction renueva la sesión con la contraseña nueva", async () => {
    const res = await cambiarPasswordAction({
      current_password: "10823304",
      new_password: "NuevaClave1",
      confirm_password: "NuevaClave1",
    });

    expect(res.success).toBe(true);
    expect(mockCambiarPassword).toHaveBeenCalledTimes(1);
    expect(mockSignIn).toHaveBeenCalledWith(
      "credentials",
      expect.objectContaining({
        email: "ana@conatel.gob.ve",
        password: "NuevaClave1",
        redirect: false,
      }),
    );
  });
});

describe("loginAction: mensaje según el motivo del rechazo (QA 2026-11-03)", () => {
  const datos = { usuario: "ana@conatel.gob.ve", password: "Clave-123" };

  it("cuenta bloqueada: lo dice explícitamente", async () => {
    mockSignIn.mockResolvedValueOnce({ error: "CredentialsSignin", code: "cuenta_bloqueada" });
    const r = await loginAction(datos);
    expect(r).toEqual({ error: expect.stringMatching(/bloqueada temporalmente/i) });
  });

  it("credenciales incorrectas: mensaje genérico que no dice cuál campo falló", async () => {
    mockSignIn.mockResolvedValueOnce({ error: "CredentialsSignin", code: "credentials" });
    const r = await loginAction(datos);
    expect(r).toEqual({ error: "Correo o contraseña incorrectos." });
  });

  it("contraseña inicial vencida: conserva su mensaje", async () => {
    mockSignIn.mockResolvedValueOnce({
      error: "CredentialsSignin",
      code: "password_inicial_vencida",
    });
    const r = await loginAction(datos);
    expect(r).toEqual({ error: expect.stringMatching(/contraseña inicial venció/i) });
  });

  it("servicio no disponible: no culpa a las credenciales (incidente 2026-12-07)", async () => {
    mockSignIn.mockResolvedValueOnce({
      error: "CredentialsSignin",
      code: "servicio_no_disponible",
    });
    const r = await loginAction(datos);
    expect(r).toEqual({
      error: expect.stringMatching(/servicio de autenticación no está disponible/i),
    });
  });
});
