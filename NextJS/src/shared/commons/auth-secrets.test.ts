import { describe, expect, it } from "vitest";

import { secretosDeSesion } from "./auth-secrets";

describe("secretosDeSesion", () => {
  it("usa AUTH_SECRET como clave vigente", () => {
    expect(secretosDeSesion({ AUTH_SECRET: "actual" })).toEqual(["actual"]);
  });

  it("acepta NEXTAUTH_SECRET como respaldo de compatibilidad", () => {
    expect(secretosDeSesion({ NEXTAUTH_SECRET: "heredada" })).toEqual(["heredada"]);
  });

  it("coloca la clave vigente primero y la anterior después para rotaciones", () => {
    expect(secretosDeSesion({ AUTH_SECRET: "nueva", AUTH_SECRET_PREVIOUS: "anterior" })).toEqual([
      "nueva",
      "anterior",
    ]);
  });

  it("ignora espacios, vacíos y claves duplicadas", () => {
    expect(
      secretosDeSesion({
        AUTH_SECRET: "  misma  ",
        AUTH_SECRET_PREVIOUS: "misma",
      }),
    ).toEqual(["misma"]);
    expect(secretosDeSesion({ AUTH_SECRET: "  " })).toEqual([]);
  });
});
