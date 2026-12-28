import { describe, expect, it } from "vitest";
import {
  IDENTIDAD_PUBLICA_DEFECTO,
  identidadDesdeApi,
  urlVersionada,
} from "./identidad-publica";

describe("identidad pública del sistema", () => {
  it("usa los valores por defecto si la API no devuelve datos", () => {
    expect(identidadDesdeApi(null)).toEqual(IDENTIDAD_PUBLICA_DEFECTO);
  });

  it("mapea textos e imágenes personalizados y completa los faltantes con el respaldo", () => {
    const identidad = identidadDesdeApi({
      textos_web: { nombre_institucion: "CONATEL Prueba", modulo_admin_nombre: "Administración" },
      imagenes: { logo_sistema_url: "/api/v1/configuracion/identidad/archivo/logo-sistema/" },
      actualizado_en: "2026-12-22T15:00:00Z",
    });
    expect(identidad.textos.nombreInstitucion).toBe("CONATEL Prueba");
    expect(identidad.textos.moduloAdminNombre).toBe("Administración");
    expect(identidad.textos.tituloLogin).toBe("Inicia Sesión Con Tus Credenciales");
    expect(identidad.imagenes.logoSistema).toContain("/identidad/archivo/logo-sistema/");
    expect(identidad.imagenes.logoLogin).toBe("/logoLogin.png");
  });

  it("versiona solo las URLs dinámicas para invalidar caché", () => {
    expect(urlVersionada("/api/v1/configuracion/identidad/archivo/logo-sistema/", "v2")).toBe(
      "/api/v1/configuracion/identidad/archivo/logo-sistema/?v=v2",
    );
    expect(urlVersionada("/logoOAC.png", "v2")).toBe("/logoOAC.png");
  });
});
