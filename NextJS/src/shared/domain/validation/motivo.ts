import { LIMITES_TEXTO } from "./limites-texto";

/**
 * Motivos y justificaciones (espejo de `validar_texto_motivo` en el backend).
 * Admiten texto legible con signos de redacción básicos; nunca símbolos como
 * `*`, controles, HTML ni cadenas compuestas solo por signos.
 */
export const MOTIVO_TEXTO =
  /^[A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑàèìòùâêîôûäëïöüÀÈÌÒÙÂÊÎÔÛÄËÏÖÜ\s.,;:()'’&%°ºª/-]+$/;

const CARACTERES_NO_PERMITIDOS =
  /[^A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑàèìòùâêîôûäëïöüÀÈÌÒÙÂÊÎÔÛÄËÏÖÜ\s.,;:()'’&%°ºª/-]/g;

export const MOTIVO_TEXTO_MSG =
  "contiene caracteres no permitidos. Use letras, números y signos de puntuación básicos.";
export const MOTIVO_LEGIBLE_MSG =
  "debe incluir texto legible; no puede contener solo símbolos o signos.";

/** Elimina lo que no pertenece a un motivo válido mientras se escribe. */
export function limpiarTextoMotivo(valor: string): string {
  return valor.replace(CARACTERES_NO_PERMITIDOS, "");
}

interface OpcionesMotivo {
  etiqueta?: string;
  min?: number;
  max?: number;
  obligatorio?: boolean;
}

/** Devuelve el mensaje de error o `null` si el motivo es válido. */
export function validarTextoMotivo(valor: string, opciones: OpcionesMotivo = {}): string | null {
  const etiqueta = opciones.etiqueta ?? "El motivo";
  const min = opciones.min ?? LIMITES_TEXTO.motivo.min;
  const max = opciones.max ?? LIMITES_TEXTO.motivo.max;
  const obligatorio = opciones.obligatorio ?? true;
  const limpio = valor.trim();

  if (!limpio && !obligatorio) return null;
  if (!limpio) return `${etiqueta} es obligatorio (mínimo ${min} caracteres).`;
  if (limpio.length < min) return `${etiqueta} es obligatorio (mínimo ${min} caracteres).`;
  if (limpio.length > max) return `${etiqueta} no puede superar ${max} caracteres.`;
  if (!MOTIVO_TEXTO.test(limpio)) return `${etiqueta} ${MOTIVO_TEXTO_MSG}`;

  const letras = limpio.match(/\p{L}/gu) ?? [];
  const alfanumericos = limpio.match(/[\p{L}\p{N}]/gu) ?? [];
  const compacto = limpio.replace(/\s+/g, "");
  if (
    letras.length === 0 ||
    alfanumericos.length < 3 ||
    alfanumericos.length * 2 < compacto.length
  ) {
    return `${etiqueta} ${MOTIVO_LEGIBLE_MSG}`;
  }
  return null;
}
