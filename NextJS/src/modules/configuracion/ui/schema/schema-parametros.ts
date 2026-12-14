/**
 * Validación Zod de los parámetros del sistema (D9). El rango y el tipo salen
 * del propio parámetro que devuelve el servidor; el backend vuelve a validar.
 */
import { z } from "zod";

import type { ParametroDTO } from "../../application/dtos/parametro-dto";
import { CLAVE_CARNETIZACION_MI_CARNET_USUARIOS } from "../../domain/value-objects/claves-parametros";

export const valorParametroSchema = z.object({
  valor: z
    .string()
    .trim()
    .max(2000, "El valor no puede superar 2000 caracteres."),
});

export type ValorParametroForm = z.infer<typeof valorParametroSchema>;

function separar(valor: string): string[] {
  return valor
    .replaceAll(";", ",")
    .split(",")
    .map((parte) => parte.trim())
    .filter(Boolean);
}

/** Devuelve el mensaje de error o `null` si el valor es válido para el parámetro. */
export function validarValorParametro(parametro: ParametroDTO, valor: string): string | null {
  if (parametro.clave === CLAVE_CARNETIZACION_MI_CARNET_USUARIOS) {
    const limpio = (valor ?? "").trim();
    if (limpio.length > 2000) return "El valor no puede superar 2000 caracteres.";
    for (const p of separar(limpio)) {
      if (!/^\d+$/.test(p)) {
        return `«${p}» no es una cédula válida.`;
      }
    }
    return null;
  }
  const base = valorParametroSchema.safeParse({ valor });
  if (!base.success) {
    return base.error.issues[0]?.message ?? "Valor inválido.";
  }
  const texto = base.data.valor;
  if (!texto && parametro.tipo !== "booleano" && !parametro.seleccionMultiple) {
    return "El valor no puede quedar vacío.";
  }

  if (parametro.tipo === "booleano") {
    return texto === "true" || texto === "false"
      ? null
      : "Seleccione activado o desactivado.";
  }
  if (parametro.seleccionMultiple) {
    const partes = separar(texto);
    if (partes.length === 0) return "Seleccione al menos una opción.";
    const permitidas = new Set(parametro.opciones.map((o) => o.valor));
    const invalidas = partes.filter((parte) => !permitidas.has(parte));
    if (invalidas.length > 0) {
      return `Estas opciones no son válidas: ${invalidas.join(", ")}.`;
    }
    return null;
  }
  if (parametro.opciones.length > 0) {
    const permitido =
      texto === parametro.valor || parametro.opciones.some((o) => o.valor === texto);
    return permitido ? null : "Seleccione una de las opciones.";
  }
  if (parametro.tipo === "entero") {
    if (!/^-?\d+$/.test(texto)) return "Escriba un número entero.";
    const numero = Number(texto);
    if (parametro.minimo !== null && numero < parametro.minimo) {
      return `El valor mínimo es ${parametro.minimo}.`;
    }
    if (parametro.maximo !== null && numero > parametro.maximo) {
      return `El valor máximo es ${parametro.maximo}.`;
    }
    return null;
  }
  return null;
}

/**
 * Texto legible de un valor: la etiqueta de su opción («1 año», «Nunca»), las
 * etiquetas de las opciones marcadas o, si el valor no está en la lista, el valor.
 */
export function etiquetaValorParametro(parametro: ParametroDTO, valor: string): string {
  if (parametro.tipo === "booleano") {
    if (valor === "true") return "Activado";
    if (valor === "false") return "Desactivado";
    return valor;
  }
  if (parametro.seleccionMultiple) {
    const partes = separar(valor);
    if (partes.length === 0) return "Ninguna opción";
    return partes
      .map((parte) => parametro.opciones.find((o) => o.valor === parte)?.etiqueta ?? parte)
      .join(", ");
  }
  if (parametro.opciones.length === 0) return valor;
  const opcion = parametro.opciones.find((o) => o.valor === valor);
  if (opcion) return opcion.etiqueta;
  return /^\d+$/.test(valor) ? `${valor} días (personalizado)` : valor;
}

/** Normaliza el texto que se envía al servidor (opciones ordenadas y sin repetir). */
export function normalizarValorParametro(parametro: ParametroDTO, valor: string): string {
  const texto = valor.trim();
  if (!parametro.seleccionMultiple) return texto;
  const partes = new Set(separar(texto));
  return parametro.opciones
    .map((opcion) => opcion.valor)
    .filter((opcion) => partes.has(opcion))
    .join(",");
}
