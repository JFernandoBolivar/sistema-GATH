import type { AccionExpediente } from "./expediente";
import { sinJerga } from "./jerga";

export type PestanaDetalle =
  "resumen" | "postulacion" | "documentos" | "incorporacion" | "historial";

export interface BloqueoVisible {
  accion: string;
  causa: string;
  /** Sección del expediente donde se resuelve (si se reconoce la causa). */
  pestana: PestanaDetalle | null;
  etiquetaPestana: string | null;
}

const ETIQUETA_PESTANA: Record<PestanaDetalle, string> = {
  resumen: "Resumen",
  postulacion: "Postulación",
  documentos: "Documentos",
  incorporacion: "Incorporación",
  historial: "Historial",
};

/** Sección que resuelve una causa de bloqueo, según su texto (solo presentación: el bloqueo lo decide el backend). */
export function pestanaDeBloqueo(causa: string): PestanaDetalle | null {
  const t = causa.toLowerCase();
  if (/psicof|reserv|punto de cuenta|incorporaci|onboarding/.test(t)) return "incorporacion";
  if (/foto|complementari|ventana\s*2|faltant|cargo|oficina/.test(t)) return "postulacion";
  if (/documento|firma|verificaci|excepci/.test(t)) return "documentos";
  return null;
}

/** Causas distintas de las acciones bloqueadas, para mostrarlas en un aviso con enlace a la sección. */
export function bloqueosVisibles(acciones: readonly AccionExpediente[]): BloqueoVisible[] {
  const vistos = new Set<string>();
  const salida: BloqueoVisible[] = [];
  for (const a of acciones) {
    if (!a.bloqueada || !a.motivoBloqueo) continue;
    const causa = sinJerga(a.motivoBloqueo);
    if (vistos.has(causa)) continue;
    vistos.add(causa);
    const pestana = pestanaDeBloqueo(a.motivoBloqueo);
    salida.push({
      accion: sinJerga(a.etiqueta),
      causa,
      pestana,
      etiquetaPestana: pestana ? ETIQUETA_PESTANA[pestana] : null,
    });
  }
  return salida;
}
