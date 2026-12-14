/** Evaluación de jubilación de un trabajador activo (panel de Bienestar Social). */
export interface JubilacionItem {
  clave: string;
  alerta_id: string | null;
  alerta_estado: "PENDIENTE" | "ATENDIDA" | "DESCARTADA";
  atendida_por_cedula: string;
  atendida_en: string | null;
  motivo_alerta: string;
  cedula: string;
  nombres: string;
  apellidos: string;
  nombre_completo: string;
  sexo: string;
  fecha_nacimiento: string | null;
  dependencia_id: number | null;
  dependencia_nombre: string;
  edad: number | null;
  edad_requerida: number | null;
  anios_servicio: number;
  anios_requeridos: number | null;
  fecha_edad: string | null;
  fecha_servicio: string | null;
  fecha_elegibilidad: string | null;
  meses_restantes: number | null;
  dias_restantes: number | null;
  estado_elegibilidad:
    | "ELEGIBLE"
    | "PROXIMO"
    | "LEJOS"
    | "DATOS_INCOMPLETOS"
    | "ANTECEDENTES_INCOMPLETOS";
  hito: string;
  motivos: string[];
  cotizaciones_por_verificar: boolean;
}

export interface ResumenJubilaciones {
  total: number;
  elegibles: number;
  proximos: number;
  datos_incompletos: number;
  atendidas: number;
  descartadas: number;
}

export interface PaginaJubilaciones {
  results: JubilacionItem[];
  total: number;
  page: number;
  page_size: number;
  resumen: ResumenJubilaciones;
}

export interface FiltrosJubilaciones {
  q?: string;
  estado?: string;
  hito?: string;
  alerta_estado?: string;
  dependencia_id?: number;
  incluir_lejos?: boolean;
  incluir_incompletos?: boolean;
  page?: number;
  page_size?: number;
}
