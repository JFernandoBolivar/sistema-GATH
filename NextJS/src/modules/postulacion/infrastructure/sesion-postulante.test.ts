import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next-auth/jwt", () => ({ decode: vi.fn() }));

import { cookies } from "next/headers";
import { decode } from "next-auth/jwt";

import { leerSesionPostulante, valorDeCookieDeSesion } from "./sesion-postulante";

describe("valorDeCookieDeSesion", () => {
  it("lee la cookie directa", () => {
    expect(
      valorDeCookieDeSesion(
        [{ name: "authjs.session-token", value: "abc" }],
        "authjs.session-token",
      ),
    ).toBe("abc");
  });

  it("une los fragmentos en orden numérico", () => {
    const cookies = [
      { name: "authjs.session-token.1", value: "BB" },
      { name: "authjs.session-token.10", value: "KK" },
      { name: "authjs.session-token.0", value: "AA" },
      { name: "otra", value: "x" },
    ];
    expect(valorDeCookieDeSesion(cookies, "authjs.session-token")).toBe("AABBKK");
  });

  it("sin cookie devuelve null", () => {
    expect(
      valorDeCookieDeSesion([{ name: "otra", value: "x" }], "authjs.session-token"),
    ).toBeNull();
  });
});

describe("leerSesionPostulante con rotación de secreto", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("prueba la clave vigente y luego la anterior", async () => {
    vi.stubEnv("AUTH_SECRET", "clave-nueva");
    vi.stubEnv("AUTH_SECRET_PREVIOUS", "clave-anterior");
    vi.mocked(cookies).mockResolvedValue({
      getAll: () => [{ name: "authjs.session-token", value: "token-cifrado" }],
    } as never);
    vi.mocked(decode).mockImplementation(async ({ secret }) => {
      if (secret === "clave-anterior") {
        return {
          postulante: {
            tokenDjango: "token-django",
            expiraEl: Math.floor(Date.now() / 1000) + 3600,
            expedienteNumero: "EXP-1",
            expedienteEstado: "EN_CAPTURA",
            debeCambiarClave: false,
          },
        } as never;
      }
      throw new Error("no matching decryption secret");
    });

    const sesion = await leerSesionPostulante();

    expect(sesion?.tokenDjango).toBe("token-django");
    expect(vi.mocked(decode)).toHaveBeenCalledTimes(2);
    expect(vi.mocked(decode).mock.calls.map(([llamada]) => llamada.secret)).toEqual([
      "clave-nueva",
      "clave-anterior",
    ]);
  });
});
