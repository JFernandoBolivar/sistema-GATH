import { describe, expect, it } from "vitest";

import {
  esDecimalValido,
  esEnteroValido,
  esSoloLetras,
  limpiarDecimal,
  limpiarDigitos,
  limpiarEntero,
  limpiarHexadecimal,
  limpiarSoloLetras,
  limpiarTelefono,
} from "./index";

describe("saneamiento de entrada", () => {
  it("limpia enteros y decimales sin aceptar letras ni signos ajenos", () => {
    expect(limpiarEntero("12a3-b")).toBe("123");
    expect(limpiarEntero("-12a3-b", true)).toBe("-123");
    expect(limpiarDecimal("1a2,5b.9")).toBe("12.59");
    expect(limpiarDecimal("-1a2,5", true)).toBe("-12.5");
    expect(limpiarDecimal("-12", false)).toBe("12");
    expect(limpiarDigitos("V-12.345.678")).toBe("12345678");
    expect(limpiarTelefono("+58 (412) 123-4567")).toBe("+584121234567");
    expect(limpiarHexadecimal("12abZZ34")).toBe("#12AB34");
  });

  it("limpia nombres sin cifras ni símbolos raros", () => {
    expect(limpiarSoloLetras("Ana María 2 #")).toBe("Ana María ");
    expect(limpiarSoloLetras("O'Brien-Pérez")).toBe("O'Brien-Pérez");
    expect(limpiarSoloLetras("José 123")).toBe("José ");
    expect(esSoloLetras("José María")).toBe(true);
    expect(esSoloLetras("José 2")).toBe(false);
  });

  it("valida números completos", () => {
    expect(esEnteroValido("123")).toBe(true);
    expect(esEnteroValido("12.3")).toBe(false);
    expect(esEnteroValido("-12", true)).toBe(true);
    expect(esDecimalValido("12.5")).toBe(true);
    expect(esDecimalValido("12.")).toBe(false);
    expect(esDecimalValido("12,5")).toBe(false);
  });
});
