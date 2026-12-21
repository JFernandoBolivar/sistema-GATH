import { describe, expect, it, vi, beforeEach } from "vitest";
import { AuthSessionExpiredError } from "./auth-errors";

// La configuración global (vitest.setup.ts) sustituye este módulo; aquí se prueba el real.
vi.unmock("@/lib/api-client");

// Mock de cookies de Next.js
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
}));

vi.mock("#/auth", () => ({
  auth: vi.fn().mockResolvedValue({
    user: { id: "30540767", name: "Admin Test", email: "admin@conatel.gob.ve" },
  }),
}));

// react cache mock para entorno de pruebas
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    cache: <T>(fn: T) => fn,
  };
});

import { ensureValidAccessToken, refreshTokens, apiFetch } from "./api-client";

describe("api-client (Gestión de tokens por sesión y refresh token)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieStoreMap.clear();
    // Reset global fetch
    vi.stubGlobal("fetch", vi.fn());
  });

  it("ensureValidAccessToken retorna true si ya existe un dj_access válido en cookies", async () => {
    cookieStoreMap.set("dj_access", { value: "valid-access-token" });

    const isValid = await ensureValidAccessToken();
    expect(isValid).toBe(true);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("si dj_access no existe, refreshTokens consume dj_refresh e invoca el endpoint de refresh", async () => {
    cookieStoreMap.set("dj_refresh", { value: "refresh-basico" });

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: "success",
        message: "Tokens renovados",
        data: {
          tokens: {
            access: "new-access-token-123",
            refresh: "new-rotated-refresh-456",
          },
        },
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const token = await refreshTokens();

    expect(token).toBe("new-access-token-123");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("api/v1/identidad/auth/refresh/"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ refresh: "refresh-basico" }),
      }),
    );

    // Debe haber fijado dj_access y dj_refresh con atributos HttpOnly
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      "dj_access",
      "new-access-token-123",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        maxAge: 15 * 60,
        path: "/",
      }),
    );
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      "dj_refresh",
      "new-rotated-refresh-456",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        maxAge: 8 * 60 * 60,
        path: "/",
      }),
    );
  });

  it("ensureValidAccessToken renueva de verdad la sesión cuando hay refresh token", async () => {
    cookieStoreMap.set("dj_access", { value: "access-por-vencer" });
    cookieStoreMap.set("dj_refresh", { value: "refresh-ensure-valid" });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: { tokens: { access: "access-renovado", refresh: "refresh-rotado" } },
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const isValid = await ensureValidAccessToken();

    expect(isValid).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("api/v1/identidad/auth/refresh/"),
      expect.objectContaining({ method: "POST" }),
    );
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      "dj_access",
      "access-renovado",
      expect.objectContaining({ maxAge: 15 * 60 }),
    );
  });

  it("comparte una sola solicitud de refresco entre llamadas concurrentes con el mismo refresh token", async () => {
    cookieStoreMap.set("dj_refresh", { value: "refresh-concurrente" });
    let resolver: (valor: unknown) => void = () => {};
    const mockFetch = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    vi.stubGlobal("fetch", mockFetch);

    const primero = refreshTokens();
    const segundo = refreshTokens();
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));

    resolver({
      ok: true,
      status: 200,
      json: async () => ({
        data: { tokens: { access: "access-unico", refresh: "refresh-unico" } },
      }),
    });

    const [token1, token2] = await Promise.all([primero, segundo]);
    expect(token1).toBe("access-unico");
    expect(token2).toBe("access-unico");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("reutiliza la renovación recién completada si otra petición aún trae el refresh anterior", async () => {
    cookieStoreMap.set("dj_refresh", { value: "refresh-que-acaba-de-rotar" });
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: { tokens: { access: "access-fresco", refresh: "refresh-nuevo" } },
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const primero = await refreshTokens();
    // Simula una petición que salió antes de que el navegador guardara el refresh rotado.
    cookieStoreMap.set("dj_refresh", { value: "refresh-que-acaba-de-rotar" });
    const segundo = await refreshTokens();

    expect(primero).toBe("access-fresco");
    expect(segundo).toBe("access-fresco");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("una falla de red al renovar no borra las cookies de sesión", async () => {
    cookieStoreMap.set("dj_access", { value: "access-vigente" });
    cookieStoreMap.set("dj_refresh", { value: "refresh-vigente" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    await expect(refreshTokens()).rejects.toThrow(/No se pudo renovar la sesión/);

    expect(mockCookieStore.set).not.toHaveBeenCalledWith(
      "dj_access",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
    expect(mockCookieStore.set).not.toHaveBeenCalledWith(
      "dj_refresh",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
  });

  it("si dj_refresh no existe, refreshTokens retorna null y no llama al backend", async () => {
    const token = await refreshTokens();
    expect(token).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("si el endpoint de refresh responde con error (ej. 401), elimina las cookies de autenticación", async () => {
    cookieStoreMap.set("dj_refresh", { value: "expired-refresh-token" });
    cookieStoreMap.set("authjs.session-token", { value: "stale-session" });

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: "Token inválido" }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const token = await refreshTokens();

    expect(token).toBeNull();
    // Verifica que se haya limpiado dj_access y dj_refresh con maxAge: 0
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

  it("apiFetch adjunta Authorization Bearer y responde los datos del endpoint", async () => {
    cookieStoreMap.set("dj_access", { value: "access-token-abc" });

    const mockFetch = vi.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ status: "success", data: [{ id: 1, nombre: "Test" }] }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const data = await apiFetch<unknown>("api/v1/personal/empleados/");

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("api/v1/personal/empleados/"),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer access-token-abc",
        }),
      }),
    );
    expect(data).toEqual({ status: "success", data: [{ id: 1, nombre: "Test" }] });
  });

  it("apiFetch renueva el token y reintenta la petición si la llamada original recibe 401", async () => {
    cookieStoreMap.set("dj_access", { value: "expired-access-token" });
    cookieStoreMap.set("dj_refresh", { value: "refresh-api-fetch" });

    let fetchCount = 0;
    const mockFetch = vi.fn().mockImplementation(async (url: string, _options: RequestInit) => {
      fetchCount++;
      if (url.includes("api/v1/identidad/auth/refresh/")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: { tokens: { access: "refreshed-token-xyz" } },
          }),
        };
      }

      // Primera llamada al recurso protegido retorna 401
      if (fetchCount === 1) {
        return {
          status: 401,
          json: async () => ({ detail: "Token expired" }),
        };
      }

      // Reintento exitoso con el nuevo token
      return {
        status: 200,
        json: async () => ({ status: "success", message: "Acceso concedido tras refresco" }),
      };
    });

    vi.stubGlobal("fetch", mockFetch);

    const result = await apiFetch<unknown>("api/v1/reportes/nomina/");

    expect(result).toEqual({ status: "success", message: "Acceso concedido tras refresco" });
    // Verificamos que el reintento se hizo con el nuevo token refrescado
    expect(mockFetch).toHaveBeenLastCalledWith(
      expect.stringContaining("api/v1/reportes/nomina/"),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer refreshed-token-xyz",
        }),
      }),
    );
  });

  it("apiFetch lanza AuthSessionExpiredError si el 401 no se puede renovar", async () => {
    cookieStoreMap.set("dj_access", { value: "expired-access-token" });
    cookieStoreMap.set("dj_refresh", { value: "invalid-refresh-token" });

    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("api/v1/identidad/auth/refresh/")) {
        return {
          ok: false,
          status: 401,
          json: async () => ({ detail: "Refresh token expired" }),
        };
      }
      return {
        status: 401,
        json: async () => ({ detail: "Unauthorized" }),
      };
    });

    vi.stubGlobal("fetch", mockFetch);

    await expect(apiFetch("api/v1/cargos/")).rejects.toThrow(AuthSessionExpiredError);
  });
});
