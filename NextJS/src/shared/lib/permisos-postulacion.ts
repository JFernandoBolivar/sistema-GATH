/** Códigos de permiso del flujo de ingreso de personal (única fuente para menú, rutas y UI). */
export const PERMISOS_POSTULACION = {
  verPeriodos: "postulacion.ver_periodos",
  gestionarPeriodos: "postulacion.gestionar_periodos",
  verBandeja: "postulacion.ver_bandeja",
  crearPostulante: "postulacion.crear_postulante",
  verificar: "postulacion.verificar",
  registrarPsicofisico: "postulacion.registrar_psicofisico",
  abrirExpediente: "postulacion.abrir_expediente",
  verSolicitudes: "postulacion.ver_solicitudes",
  reservarPuesto: "postulacion.reservar_puesto",
  declararDisponibilidad: "postulacion.declarar_disponibilidad",
  verIngresos: "postulacion.ver_ingresos",
  aprobarIngreso: "postulacion.aprobar_ingreso",
} as const;

export const PERMISOS_VER_PERIODOS = [
  PERMISOS_POSTULACION.verPeriodos,
  PERMISOS_POSTULACION.gestionarPeriodos,
] as const;

/** Permisos que abren «Gestión de Trabajadores → Ingreso de personal». */
export const PERMISOS_INGRESO_POSTULACION = [
  PERMISOS_POSTULACION.verBandeja,
  PERMISOS_POSTULACION.verPeriodos,
  PERMISOS_POSTULACION.gestionarPeriodos,
  PERMISOS_POSTULACION.verSolicitudes,
  PERMISOS_POSTULACION.verIngresos,
] as const;
