/** Motivos de carnet de respaldo cuando el catálogo configurable no responde o está vacío. */
export interface MotivoCarnetBase {
  id: number;
  texto: string;
}

export const MOTIVOS_CARNET_BASE: MotivoCarnetBase[] = [
  { id: 1, texto: "PRIMERA EMISIÓN — Nuevo ingreso a CONATEL" },
  { id: 2, texto: "RENOVACIÓN — Vencimiento de credencial" },
  { id: 3, texto: "PÉRDIDA — Extravío de credencial previa" },
  { id: 4, texto: "DAÑO — Deterioro del material físico" },
  { id: 5, texto: "ACTUALIZACIÓN — Cambio de cargo o adscripción" },
];
