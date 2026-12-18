/**
 * Tipos y reglas de presentación de la bandeja de Captación (D-7/D-8).
 *
 * Aquí NO viven las reglas de la máquina de estados: las acciones disponibles salen del backend
 * (`acciones[]`) y la interfaz solo las dibuja.
 */

import type { TipoEntrega } from "./entrega";
import type { PuntoCuentaCaptacion, Reserva } from "./ingreso-corto";

export type TonoEstado = "success" | "warning" | "danger" | "info" | "neutral";

export interface DescripcionEstado {
  etiqueta: string;
  tono: TonoEstado;
}

const ESTADOS: Record<string, DescripcionEstado> = {
  PRE_REGISTRADO: { etiqueta: "Registrado", tono: "neutral" },
  EN_CAPTURA: { etiqueta: "El postulante captura datos", tono: "info" },
  ENVIADO_CAPTACION: { etiqueta: "Por revisar", tono: "warning" },
  EN_CORRECCION_DATOS: { etiqueta: "Devuelto al postulante", tono: "warning" },
  RECHAZADO_CAPTACION: { etiqueta: "Rechazado por Captación", tono: "danger" },
  EN_PRESUPUESTO: { etiqueta: "En Presupuesto", tono: "info" },
  EN_CORRECCION_CARGO: { etiqueta: "Cargo por corregir", tono: "warning" },
  DIFERIDO_PRESUPUESTO: { etiqueta: "Diferido por Presupuesto", tono: "warning" },
  EN_DIRECCION_GENERAL: { etiqueta: "En Dirección General", tono: "info" },
  RECHAZADO_DIRECCION: { etiqueta: "Rechazado por Dirección", tono: "danger" },
  APROBADO: { etiqueta: "Aprobado", tono: "success" },
  CONSOLIDANDO: { etiqueta: "Completando expediente", tono: "info" },
  EN_REVISION_FINAL: { etiqueta: "Revisión final", tono: "warning" },
  LISTO_PARA_ASIGNAR: { etiqueta: "Listo para asignar", tono: "success" },
  CONTRATADO: { etiqueta: "Contratado", tono: "success" },
  EXPIRADO: { etiqueta: "Plazo vencido", tono: "danger" },
  DESISTIDO: { etiqueta: "Desistido", tono: "neutral" },
};

/** Etiqueta en lenguaje claro y tono de la insignia de un estado (los desconocidos se muestran tal cual). */
export function describirEstado(estado: string): DescripcionEstado {
  return ESTADOS[estado] ?? { etiqueta: estado, tono: "neutral" };
}

export type PestanaBandeja = "por_revisar" | "por_contactar" | "en_correccion" | "en_presupuesto" | "todos";

export interface DefinicionPestana {
  id: PestanaBandeja;
  etiqueta: string;
  /** Estados que filtra la pestaña (vacío = todos). */
  estados: string[];
  /** Pestaña «Por contactar»: se filtra por `?por_contactar=true`, no por estado. */
  porContactar?: boolean;
}

export const PESTANAS: DefinicionPestana[] = [
  { id: "por_revisar", etiqueta: "Por revisar", estados: ["ENVIADO_CAPTACION", "EN_REVISION_FINAL"] },
  { id: "por_contactar", etiqueta: "Por contactar", estados: [], porContactar: true },
  { id: "en_correccion", etiqueta: "En corrección", estados: ["EN_CORRECCION_DATOS", "EN_CORRECCION_CARGO"] },
  { id: "en_presupuesto", etiqueta: "En Presupuesto", estados: ["EN_PRESUPUESTO", "DIFERIDO_PRESUPUESTO"] },
  { id: "todos", etiqueta: "Todos", estados: [] },
];

export function estadosDePestana(id: PestanaBandeja): string[] {
  return PESTANAS.find((p) => p.id === id)?.estados ?? [];
}

// --- Bandeja ---
export interface PostulanteResumen {
  cedula: string;
  nombres: string;
  apellidos: string;
}

export interface FilaBandeja {
  id: string;
  numero: string;
  estado: string;
  ventana: number | null;
  venceEl: string | null;
  ultimoCambio: string | null;
  esReingreso: boolean;
  pendienteDeCaptacion: boolean;
  contactoPendiente: boolean;
  contactoPendienteDesde: string | null;
  contactoAtrasado: boolean;
  postulante: PostulanteResumen;
}

export interface PaginaBandeja {
  resultados: FilaBandeja[];
  total: number;
  pagina: number;
  tamano: number;
  totalPaginas: number;
}

export interface FiltrosBandeja {
  estados: string[];
  /** Solo los expedientes con el contacto al postulante pendiente. */
  porContactar?: boolean;
  q?: string;
  desde?: string;
  hasta?: string;
  pagina: number;
  tamano: number;
}

// --- Detalle ---
export interface AccionExpediente {
  destino: string;
  etiqueta: string;
  requiereMotivo: boolean;
  requierePropuesta: boolean;
  bloqueada: boolean;
  motivoBloqueo: string;
  sugerida: boolean;
  /**
   * Código estable de las acciones que NO son una transición simple (M-1): `reservar_puesto`, `liberar_reserva`,
   * `generar_punto_cuenta`, `registrar_aprobacion`, `adjuntar_punto_cuenta_firmado`. Vacío en las demás.
   */
  codigo?: string;
  /** La acción pide la fecha de la firma (aprobación fuera del sistema). */
  requiereFecha?: boolean;
}

export interface HitoHistorial {
  estadoOrigen: string | null;
  estadoDestino: string;
  fecha: string;
  actorCedula: string;
  actorTipo: string;
  /** Nombre de quien actuó, si el backend lo envía (si no, se muestra la cédula). */
  actorNombre?: string | null;
  motivo: string;
  /** Asiento sin cambio de estado (p. ej. `ENLACE_ACTIVACION_ENVIADO`); `null` en un cambio de estado normal. */
  tipo?: string | null;
  /** Correo enmascarado (`ju***@gmail.com`) de los asientos del enlace de activación. */
  correoEnmascarado?: string | null;
}

/** Último enlace de activación enviado al postulante (el correo siempre enmascarado). */
export interface EnlaceActivacionInfo {
  estado: "PENDIENTE" | "USADO" | "VENCIDO" | "ANULADO" | "BLOQUEADO";
  enviadoA: string;
  enviadoEl: string | null;
  venceEl: string | null;
  usadoEl: string | null;
}

export interface ResultadoPsicofisico {
  resultado: "APTO" | "NO_APTO" | null;
  obligatorio: boolean;
  fechaAplicacion: string | null;
  observaciones: string;
  tieneInforme: boolean;
  informeTamano: number | null;
  registradoPor: string | null;
  registradoEl: string | null;
  sugiereRechazo: boolean;
}

export interface PropuestaCargo {
  cargoId: number | null;
  cargoEspecificoId: number | null;
  tipoNominaId: number | null;
  direccionGeneralId: number | null;
  direccionLineaId: number | null;
  coordinacionId: number | null;
  dependenciaId: number | null;
  cargoTexto: string;
  oficinaTexto: string;
  /** Nombres resueltos del catálogo (cargo, específico, nómina, dependencia, direcciones, coordinación). */
  nombres?: Record<string, string>;
}

/** Nombre legible del cargo propuesto (catálogo si existe; texto libre como respaldo). */
export function nombreCargoPropuesta(p: PropuestaCargo): string {
  return p.nombres?.cargo_especifico || p.nombres?.cargo || p.cargoTexto || "";
}

/** Oficina propuesta en jerarquía legible (o texto libre legado). */
export function nombreOficinaPropuesta(p: PropuestaCargo): string {
  const partes = [
    p.nombres?.direccion_general,
    p.nombres?.direccion_linea,
    p.nombres?.coordinacion,
    p.nombres?.dependencia,
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(" › ") : p.oficinaTexto || "";
}

export interface FotoExpediente {
  tiene: boolean;
  subidaEl: string | null;
  tamano: number | null;
  /** Ruta del proxy del mismo origen (el token nunca llega al navegador). */
  url: string | null;
}

export interface FaltanteVentana2 {
  seccion: string;
  campo: string;
  mensaje: string;
}

export interface DetalleExpediente {
  expediente: {
    contactoPendiente: boolean;
    contactoPendienteDesde: string | null;
    contactoAtrasado: boolean;
    id: string;
    numero: string;
    estado: string;
    ventana: number | null;
    venceEl: string | null;
    fechaApertura: string | null;
    fechaCierre: string | null;
    observaciones: string;
    esReingreso: boolean;
    propuesta: PropuestaCargo;
  };
  /** Etapas del ingreso que este expediente recorre dentro del sistema (copia hecha al crearse). */
  flujo: {
    requierePresupuesto: boolean;
    requiereDireccionGeneral: boolean;
    /** Opción de reingreso de pasivos con que se abrió el expediente: permitir / cerrar_al_contratar / no_permitir. */
    reingresoPasivo: string;
  };
  /** Reserva del puesto (hecha por Presupuesto o, sin Presupuesto, por Captación). */
  reserva: Reserva | null;
  /** Punto de Cuenta de ingreso emitido, con la aprobación fuera del sistema si la hubo. */
  puntoCuenta: PuntoCuentaCaptacion | null;
  postulante: {
    id: string;
    cedula: string;
    nombres: string;
    apellidos: string;
    correo: string;
    telefonoMovil: string;
    esReingreso: boolean;
    /** Era jubilado o pensionado (trabajador pasivo) al darlo de alta. */
    esPasivo: boolean;
  };
  datosVentana1: Record<string, unknown>;
  datosVentana2: Record<string, unknown>;
  /** Los datos de la Ventana 2 con el nombre de cada catálogo (`null` si aún no hay). */
  datosVentana2Legible: Record<string, unknown> | null;
  ventana2Faltantes: FaltanteVentana2[] | null;
  foto: FotoExpediente;
  enlaceActivacion: EnlaceActivacionInfo | null;
  historial: HitoHistorial[];
  psicofisico: ResultadoPsicofisico;
  acciones: AccionExpediente[];
}

// --- Credencial (se muestra UNA vez) ---
export interface CredencialEmitida {
  usuario: string;
  /** Vacía con la entrega por correo: no existe contraseña temporal. */
  claveTemporal: string;
  ventana: number | null;
  venceEl: string | null;
  debeCambiarClave: boolean;
  /** Presente solo con la entrega por correo: a dónde se envió el enlace (enmascarado) y hasta cuándo sirve. */
  enlace?: { enviadoA: string; venceEl: string | null } | null;
}

/** Detalle más la credencial NUEVA (solo al reabrir la Ventana 2 u observar faltantes; se muestra UNA vez). */
export interface ResultadoTransicion {
  detalle: DetalleExpediente;
  credencial: CredencialEmitida | null;
}

export interface AltaPostulanteResultado {
  expedienteId: string;
  numero: string;
  esReingreso: boolean;
  credencial: CredencialEmitida;
  mensaje: string;
}

export interface DatosAltaPostulante {
  cedula: string;
  nombres: string;
  apellidos: string;
  nacionalidad?: "V" | "E";
  correo?: string;
  telefonoMovil?: string;
  entrega?: TipoEntrega;
  periodoId?: string;
}

/** Cuerpo `datos` de la transición hacia Presupuesto (claves del backend). */
export interface DatosPropuesta {
  cargo_id?: number | null;
  cargo_especifico_id?: number | null;
  tipo_nomina_id?: number | null;
  direccion_general_id?: number | null;
  direccion_linea_id?: number | null;
  coordinacion_id?: number | null;
  dependencia_id?: number | null;
  cargo_texto?: string;
  oficina_texto?: string;
  observaciones?: string;
}

export interface DatosTransicion {
  destino: string;
  motivo?: string;
  datos?: DatosPropuesta;
  /** Solo al reabrir la Ventana 2 u observar faltantes: cómo se entrega el acceso nuevo. */
  entrega?: TipoEntrega;
}

export interface DatosPsicofisico {
  resultado: "APTO" | "NO_APTO";
  fechaAplicacion: string;
  observaciones?: string;
}

/** Resultado uniforme de las Server Actions: el motivo llega en español, sin lanzar al navegador. */
export type ResultadoAccion<T> =
  | { ok: true; data: T; mensaje?: string }
  | { ok: false; error: string; errores?: Record<string, string[]>; codigo?: string };
