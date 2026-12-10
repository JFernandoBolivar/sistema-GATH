import { describe, expect, it } from "vitest";
import { schemaAds } from "./schemaAds";
import { schemaCategory } from "./schemaCategory";
import { schemaRegionTalla } from "./schemaRegionTalla";
import { schemaPatologys } from "./schemaPatologys";
import { schemaAllergies } from "./schemaAllergies";
import { schemaDisability } from "./schemaDisability";
import { schemaTalla } from "./schemaTalla";

describe("schemas de retroalimentación: longitudes", () => {
  it("organismo: 2 a 50 caracteres", () => {
    expect(schemaAds.safeParse({ Organismoadscrito: "A" }).success).toBe(false);
    expect(schemaAds.safeParse({ Organismoadscrito: "CONATEL" }).success).toBe(true);
    expect(schemaAds.safeParse({ Organismoadscrito: "X".repeat(51) }).success).toBe(false);
  });

  it("categoría: 2 a 100 caracteres y recorta espacios", () => {
    expect(schemaCategory.safeParse({ nombre_categoria: " a " }).success).toBe(false);
    expect(schemaCategory.safeParse({ nombre_categoria: "X".repeat(101) }).success).toBe(false);
    expect(schemaCategory.parse({ nombre_categoria: "  Visual  " }).nombre_categoria).toBe("Visual");
  });

  it("región de talla: máximo 10", () => {
    expect(schemaRegionTalla.safeParse({ codigo: "X".repeat(11) }).success).toBe(false);
    expect(schemaRegionTalla.safeParse({ codigo: "US" }).success).toBe(true);
  });

  it("patología: mínimo 2", () => {
    expect(schemaPatologys.safeParse({ patologia: "a", categoria_id: 1 }).success).toBe(false);
    expect(schemaPatologys.safeParse({ patologia: "Asma", categoria_id: 1 }).success).toBe(true);
  });
});


describe("retroalimentación: caracteres permitidos", () => {
  it("patología admite cifras clínicas, pero no solo números, símbolos ni emojis", () => {
    expect(schemaPatologys.safeParse({ patologia: "Diabetes tipo 2", categoria_id: 1 }).success).toBe(true);
    expect(schemaPatologys.safeParse({ patologia: "COVID-19", categoria_id: 1 }).success).toBe(true);
    expect(schemaPatologys.safeParse({ patologia: "12345", categoria_id: 1 }).success).toBe(false);
    expect(schemaPatologys.safeParse({ patologia: "@@@", categoria_id: 1 }).success).toBe(false);
    expect(schemaPatologys.safeParse({ patologia: "Asma 😷", categoria_id: 1 }).success).toBe(false);
  });

  it("alergia y discapacidad exigen letras y rechazan símbolos", () => {
    expect(schemaAllergies.safeParse({ alergia: "Penicilina", categoria_id: 1 }).success).toBe(true);
    expect(schemaAllergies.safeParse({ alergia: "123", categoria_id: 1 }).success).toBe(false);
    expect(schemaAllergies.safeParse({ alergia: "###", categoria_id: 1 }).success).toBe(false);
    expect(schemaDisability.safeParse({ discapacidad: "Visual", categoria_id: 1 }).success).toBe(true);
    expect(schemaDisability.safeParse({ discapacidad: "123", categoria_id: 1 }).success).toBe(false);
  });

  it("organismo y categoría no admiten solo números ni símbolos", () => {
    expect(schemaAds.safeParse({ Organismoadscrito: "CONATEL" }).success).toBe(true);
    expect(schemaAds.safeParse({ Organismoadscrito: "12345" }).success).toBe(false);
    expect(schemaAds.safeParse({ Organismoadscrito: "***" }).success).toBe(false);
    expect(schemaCategory.safeParse({ nombre_categoria: "Visual" }).success).toBe(true);
    expect(schemaCategory.safeParse({ nombre_categoria: "123" }).success).toBe(false);
  });

  it("región y talla aceptan códigos alfanuméricos", () => {
    expect(schemaRegionTalla.safeParse({ codigo: "US" }).success).toBe(true);
    expect(schemaRegionTalla.safeParse({ codigo: "US!" }).success).toBe(false);
    expect(schemaTalla.safeParse({ valor: "38", tipo_prenda: 1, region: 1 }).success).toBe(true);
    expect(schemaTalla.safeParse({ valor: "38/40", tipo_prenda: 1, region: 1 }).success).toBe(true);
    expect(schemaTalla.safeParse({ valor: "!!", tipo_prenda: 1, region: 1 }).success).toBe(false);
  });
});
