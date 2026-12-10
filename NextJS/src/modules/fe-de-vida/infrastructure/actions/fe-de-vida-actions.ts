"use server";

import { unstable_rethrow } from "next/navigation";
import { generateTraceId } from "@/shared/infrastructure/logging/trace-context";
import { logAudit } from "@/shared/infrastructure/logging/logger-server";
import { errorDeAccion, handleSessionExpired } from "@/shared/infrastructure/http/errors";
import type {
  CoberturaDTO,
  DetalleRevisionDTO,
  DetalleSolicitudDTO,
  EstadisticasDTO,
  EvidenciaImagenDTO,
  InicioPresencialDTO,
  PaginaDTO,
  PasivoEstadisticaDTO,
  ParticipanteProrrogaDTO,
  PasivoPresencialDTO,
  ProcesoDTO,
  ProrrogaDTO,
  ReenvioConstanciaDTO,
  RegenerarConstanciaDTO,
  ResultadoAccion,
  SolicitudDTO,
  TipoPensionDTO,
  VigenteDTO,
} from "../../application/dtos/fe-de-vida-dto";
import {
  descargarConstancia,
  enviarSolicitud,
  guardarBorrador,
  iniciarSolicitud,
  listarMisSolicitudes,
  marcarGuiaVista,
  obtenerMiSolicitud,
  obtenerVigente,
  subirEvidencia,
} from "../../application/use-cases/gestionar-fe-de-vida-pasivo";
import {
  aprobarDirecto,
  devolverSolicitud,
  listarBandeja,
  obtenerDetalleRevision,
  obtenerEvidencia,
  rechazarSolicitud,
  reenviarConstancia,
  regenerarConstancia,
  registrarCheck,
  retirarCheck,
} from "../../application/use-cases/gestionar-fe-de-vida-bienestar";
import {
  abrirProceso,
  cerrarProceso,
  crearProceso,
  editarProceso,
  extenderProrroga,
  listarCobertura,
  listarProcesos,
  listarProrrogas,
  listarTiposPension,
  prorrogarProceso,
  prorrogarProcesoLote,
} from "../../application/use-cases/gestionar-procesos";
import {
  listarPasivosEstadistica,
  obtenerEstadisticas,
} from "../../application/use-cases/gestionar-estadisticas";
import {
  buscarPasivosPresencial,
  descargarConstanciaBienestar,
  descargarPlanilla,
  enviarPresencial,
  guardarBorradorPresencial,
  iniciarSolicitudPresencial,
  subirEvidenciaPresencial,
} from "../../application/use-cases/gestionar-fe-de-vida-presencial";
import type {
  CambioEntrada,
  DatosProceso,
  DatosProrroga,
  DatosProrrogaLote,
  FiltrosBandeja,
  FiltrosCobertura,
  FiltrosEstadisticas,
  FiltrosHistorial,
  FiltrosListadoEstadistica,
  FiltrosProcesos,
} from "../../domain/ports/repo-fe-de-vida";
import { repoFeDeVidaApi as repo } from "../repositories/repo-fe-de-vida-api";
import { feDeVidaApi } from "../http/fe-de-vida-api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idValido(id: string): string {
  if (!UUID.test(id)) throw new Error("El identificador no es válido.");
  return id;
}

/** Ejecuta un caso de uso y devuelve un resultado serializable con mensajes en español. */
async function ejecutar<T>(
  nombre: string,
  mensajeOk: string,
  mensajeError: string,
  fn: () => Promise<T>,
): Promise<ResultadoAccion<T>> {
  const traceId = generateTraceId();
  const inicio = Date.now();
  try {
    const datos = await fn();
    await logAudit({ traceId, action: nombre, status: "SUCCESS", durationMs: Date.now() - inicio });
    return { ok: true, mensaje: mensajeOk, datos };
  } catch (error) {
    unstable_rethrow(error);
    await logAudit({ traceId, action: nombre, status: "FAILED", durationMs: Date.now() - inicio });
    handleSessionExpired(error);
    const err = errorDeAccion(error, mensajeError);
    return {
      ok: false,
      mensaje: err.error,
      errores: err.errores,
    };
  }
}

// ── Pasivo ──
export async function obtenerVigenteAction(): Promise<ResultadoAccion<VigenteDTO | null>> {
  return ejecutar("feDeVida.vigente", "", "No se pudo cargar el proceso de fe de vida.", () =>
    obtenerVigente(repo),
  );
}

export async function marcarGuiaVistaAction(
  procesoId: string,
): Promise<ResultadoAccion<boolean>> {
  return ejecutar("feDeVida.marcarGuiaVista", "Guía marcada como vista.", "No se pudo registrar la guía vista.", () =>
    marcarGuiaVista(repo, idValido(procesoId)),
  );
}

export async function iniciarSolicitudAction(): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar("feDeVida.iniciar", "Solicitud iniciada.", "No se pudo iniciar la solicitud.", () =>
    iniciarSolicitud(repo),
  );
}

export async function listarMisSolicitudesAction(
  filtros: Partial<FiltrosHistorial> = {},
): Promise<ResultadoAccion<PaginaDTO<SolicitudDTO>>> {
  return ejecutar("feDeVida.historial", "", "No se pudo cargar su historial.", () =>
    listarMisSolicitudes(repo, filtros),
  );
}

export async function obtenerMiSolicitudAction(
  id: string,
): Promise<ResultadoAccion<DetalleSolicitudDTO>> {
  return ejecutar("feDeVida.miSolicitud", "", "No se pudo cargar la solicitud.", () =>
    obtenerMiSolicitud(repo, idValido(id)),
  );
}

export async function guardarBorradorAction(
  id: string,
  cambios: CambioEntrada[],
  opciones?: { sinCorreoAlternativo?: boolean; justificacionSinCorreo?: string },
): Promise<ResultadoAccion<DetalleSolicitudDTO>> {
  return ejecutar("feDeVida.borrador", "Borrador guardado.", "No se pudo guardar el borrador.", () =>
    guardarBorrador(repo, idValido(id), cambios, opciones),
  );
}

/** `formData`: `solicitudId`, `file` y `origen` (CAMARA | ARCHIVO). */
export async function subirEvidenciaAction(formData: FormData): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar("feDeVida.evidencia", "Foto cargada.", "No se pudo cargar la foto.", async () => {
    const archivo = formData.get("file");
    if (!(archivo instanceof File)) throw new Error("Seleccione una foto.");
    const origen = String(formData.get("origen") ?? "");
    if (origen !== "CAMARA" && origen !== "ARCHIVO") {
      throw new Error("El origen de la foto debe ser CAMARA o ARCHIVO.");
    }
    return subirEvidencia(repo, idValido(String(formData.get("solicitudId") ?? "")), {
      archivo,
      origen,
      metadatos: { nombre_archivo: archivo.name, tamano_bytes: archivo.size },
    });
  });
}

export async function enviarSolicitudAction(id: string): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar(
    "feDeVida.enviar",
    "Su fe de vida fue enviada a Bienestar Social.",
    "No se pudo enviar la solicitud.",
    () => enviarSolicitud(repo, idValido(id)),
  );
}

/** Constancia en PDF como base64 (las Server Actions no devuelven binarios). */
export async function descargarConstanciaAction(id: string): Promise<ResultadoAccion<string>> {
  return ejecutar("feDeVida.constancia", "", "No se pudo descargar la constancia.", async () => {
    const blob = await descargarConstancia(repo, idValido(id));
    return Buffer.from(await blob.arrayBuffer()).toString("base64");
  });
}

// ── Bienestar ──
export async function listarBandejaAction(
  filtros: Partial<FiltrosBandeja> = {},
): Promise<ResultadoAccion<PaginaDTO<SolicitudDTO>>> {
  return ejecutar("feDeVida.bandeja", "", "No se pudo cargar la bandeja.", () =>
    listarBandeja(repo, filtros),
  );
}

export async function obtenerDetalleRevisionAction(
  id: string,
): Promise<ResultadoAccion<DetalleRevisionDTO>> {
  return ejecutar("feDeVida.detalle", "", "No se pudo cargar la solicitud.", () =>
    obtenerDetalleRevision(repo, idValido(id)),
  );
}

/** Foto con la cédula: Django la sirve; la sesión viaja en el servidor y el navegador nunca ve el token. */
export async function obtenerEvidenciaAction(
  id: string,
): Promise<ResultadoAccion<EvidenciaImagenDTO>> {
  return ejecutar("feDeVida.evidencia", "", "No se pudo obtener la foto.", () =>
    obtenerEvidencia(repo, idValido(id)),
  );
}

export async function registrarCheckAction(id: string): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar("feDeVida.check", "Check registrado.", "No se pudo registrar el check.", () =>
    registrarCheck(repo, idValido(id)),
  );
}

export async function retirarCheckAction(
  id: string,
  motivo: string,
): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar("feDeVida.retirarCheck", "Check retirado.", "No se pudo retirar el check.", () =>
    retirarCheck(repo, idValido(id), motivo),
  );
}

export async function aprobarDirectoAction(
  id: string,
  justificacion: string,
): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar("feDeVida.aprobarDirecto", "Solicitud aprobada.", "No se pudo aprobar.", () =>
    aprobarDirecto(repo, idValido(id), justificacion),
  );
}

export async function devolverSolicitudAction(
  id: string,
  motivo: string,
  requiereNuevaFoto: boolean,
): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar(
    "feDeVida.devolver",
    "Solicitud devuelta para corrección.",
    "No se pudo devolver la solicitud.",
    () => devolverSolicitud(repo, idValido(id), motivo, requiereNuevaFoto),
  );
}

export async function rechazarSolicitudAction(
  id: string,
  motivo: string,
): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar("feDeVida.rechazar", "Solicitud rechazada.", "No se pudo rechazar.", () =>
    rechazarSolicitud(repo, idValido(id), motivo),
  );
}

export async function reenviarConstanciaAction(
  id: string,
): Promise<ResultadoAccion<ReenvioConstanciaDTO>> {
  return ejecutar(
    "feDeVida.reenviarConstancia",
    "Constancia reenviada por correo.",
    "No se pudo reenviar la constancia.",
    () => reenviarConstancia(repo, idValido(id)),
  );
}

export async function regenerarConstanciaAction(
  id: string,
  reenviar = false,
): Promise<ResultadoAccion<RegenerarConstanciaDTO>> {
  return ejecutar(
    "feDeVida.regenerarConstancia",
    "Constancia regenerada exitosamente.",
    "No se pudo regenerar la constancia.",
    () => regenerarConstancia(repo, idValido(id), reenviar),
  );
}

// ── Procesos y prórrogas ──
export async function listarProcesosAction(
  filtros: Partial<FiltrosProcesos> = {},
): Promise<ResultadoAccion<PaginaDTO<ProcesoDTO>>> {
  return ejecutar("feDeVida.procesos", "", "No se pudieron cargar los procesos.", () =>
    listarProcesos(repo, filtros),
  );
}

export async function listarTiposPensionAction(): Promise<ResultadoAccion<TipoPensionDTO[]>> {
  return ejecutar("feDeVida.tiposPension", "", "No se pudieron cargar los tipos de pensión.", () =>
    listarTiposPension(repo),
  );
}

export async function crearProcesoAction(datos: DatosProceso): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("feDeVida.crearProceso", "Proceso creado.", "No se pudo crear el proceso.", () =>
    crearProceso(repo, datos),
  );
}

export async function editarProcesoAction(
  id: string,
  datos: DatosProceso,
): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("feDeVida.editarProceso", "Proceso actualizado.", "No se pudo guardar el proceso.", () =>
    editarProceso(repo, idValido(id), datos),
  );
}

export async function abrirProcesoAction(id: string): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("feDeVida.abrirProceso", "Proceso abierto.", "No se pudo abrir el proceso.", () =>
    abrirProceso(repo, idValido(id)),
  );
}

export async function cerrarProcesoAction(id: string): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("feDeVida.cerrarProceso", "Proceso cerrado.", "No se pudo cerrar el proceso.", () =>
    cerrarProceso(repo, idValido(id)),
  );
}

export async function listarProrrogasAction(
  procesoId: string,
): Promise<ResultadoAccion<ProrrogaDTO[]>> {
  return ejecutar("feDeVida.prorrogas", "", "No se pudo cargar el historial de prórrogas.", () =>
    listarProrrogas(repo, idValido(procesoId)),
  );
}

export async function buscarParticipantesProrrogaAction(
  procesoId: string,
  q = "",
  limit = 200,
): Promise<ResultadoAccion<ParticipanteProrrogaDTO[]>> {
  return ejecutar(
    "feDeVida.buscarParticipantesProrroga",
    "",
    "No se pudieron cargar los pasivos del proceso.",
    async () => {
      const res = await feDeVidaApi.participantesProrroga(idValido(procesoId), q, limit);
      return res.data;
    },
  );
}

export async function prorrogarProcesoAction(
  procesoId: string,
  datos: DatosProrroga,
): Promise<ResultadoAccion<ProrrogaDTO>> {
  return ejecutar("feDeVida.prorrogar", "Prórroga concedida.", "No se pudo conceder la prórroga.", () =>
    prorrogarProceso(repo, idValido(procesoId), datos),
  );
}

export async function prorrogarProcesoLoteAction(
  procesoId: string,
  datos: DatosProrrogaLote,
): Promise<ResultadoAccion<ProrrogaDTO[]>> {
  return ejecutar(
    "feDeVida.prorrogarLote",
    "Prórrogas concedidas.",
    "No se pudieron conceder las prórrogas.",
    () => prorrogarProcesoLote(repo, idValido(procesoId), datos),
  );
}

export async function extenderProrrogaAction(
  procesoId: string,
  prorrogaId: string,
  datos: DatosProrroga,
): Promise<ResultadoAccion<ProrrogaDTO>> {
  return ejecutar("feDeVida.extenderProrroga", "Prórroga extendida.", "No se pudo extender la prórroga.", () =>
    extenderProrroga(repo, idValido(procesoId), idValido(prorrogaId), datos),
  );
}

// ── Cobertura ──
export async function listarCoberturaAction(
  filtros: Partial<FiltrosCobertura> = {},
): Promise<ResultadoAccion<PaginaDTO<CoberturaDTO>>> {
  return ejecutar("feDeVida.cobertura", "", "No se pudo cargar la cobertura.", () =>
    listarCobertura(repo, filtros),
  );
}

// ── Estadísticas (O21) ──
export async function obtenerEstadisticasAction(
  filtros: Partial<FiltrosEstadisticas> = {},
): Promise<ResultadoAccion<EstadisticasDTO>> {
  return ejecutar("feDeVida.estadisticas", "", "No se pudieron cargar las estadísticas.", () =>
    obtenerEstadisticas(repo, filtros),
  );
}

export async function listarPasivosEstadisticaAction(
  filtros: Partial<FiltrosListadoEstadistica> = {},
): Promise<ResultadoAccion<PaginaDTO<PasivoEstadisticaDTO>>> {
  return ejecutar("feDeVida.estadisticasListado", "", "No se pudo cargar el listado.", () =>
    listarPasivosEstadistica(repo, filtros),
  );
}

// ── Presencial (Bienestar Social) ──
export async function buscarPasivosPresencialAction(
  filtros: { texto?: string; limit?: number; offset?: number } = {},
): Promise<ResultadoAccion<PaginaDTO<PasivoPresencialDTO>>> {
  return ejecutar("feDeVida.buscarPresencial", "", "No se pudo realizar la búsqueda.", () =>
    buscarPasivosPresencial(repo, filtros),
  );
}

export async function iniciarSolicitudPresencialAction(
  cedula: string,
): Promise<ResultadoAccion<InicioPresencialDTO>> {
  return ejecutar(
    "feDeVida.iniciarPresencial",
    "Solicitud presencial iniciada.",
    "No se pudo iniciar la solicitud presencial.",
    () => iniciarSolicitudPresencial(repo, cedula),
  );
}

export async function guardarBorradorPresencialAction(
  id: string,
  cambios: CambioEntrada[],
  opciones?: { sinCorreoAlternativo?: boolean; justificacionSinCorreo?: string },
): Promise<ResultadoAccion<DetalleSolicitudDTO>> {
  return ejecutar(
    "feDeVida.borradorPresencial",
    "Borrador presencial guardado.",
    "No se pudo guardar el borrador.",
    () => guardarBorradorPresencial(repo, idValido(id), cambios, opciones),
  );
}

export async function subirEvidenciaPresencialAction(
  formData: FormData,
): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar(
    "feDeVida.evidenciaPresencial",
    "Foto cargada correctamente.",
    "No se pudo cargar la foto.",
    async () => {
      const archivo = formData.get("file");
      if (!(archivo instanceof File)) throw new Error("Seleccione una foto.");
      const origen = String(formData.get("origen") ?? "");
      if (origen !== "CAMARA" && origen !== "ARCHIVO") {
        throw new Error("El origen de la foto debe ser CAMARA o ARCHIVO.");
      }
      return subirEvidenciaPresencial(repo, idValido(String(formData.get("solicitudId") ?? "")), {
        archivo,
        origen,
        metadatos: { nombre_archivo: archivo.name, tamano_bytes: archivo.size },
      });
    },
  );
}

export async function enviarPresencialAction(
  id: string,
): Promise<ResultadoAccion<SolicitudDTO>> {
  return ejecutar(
    "feDeVida.enviarPresencial",
    "Acta presencial consignada con éxito.",
    "No se pudo consignar la solicitud presencial.",
    () => enviarPresencial(repo, idValido(id)),
  );
}

export async function descargarConstanciaBienestarAction(
  id: string,
): Promise<ResultadoAccion<string>> {
  return ejecutar(
    "feDeVida.constanciaBienestar",
    "",
    "No se pudo descargar la constancia.",
    async () => {
      const blob = await descargarConstanciaBienestar(repo, idValido(id));
      return Buffer.from(await blob.arrayBuffer()).toString("base64");
    },
  );
}

export async function descargarPlanillaAction(
  id: string,
): Promise<ResultadoAccion<string>> {
  return ejecutar(
    "feDeVida.planilla",
    "",
    "No se pudo descargar la planilla.",
    async () => {
      const blob = await descargarPlanilla(repo, idValido(id));
      return Buffer.from(await blob.arrayBuffer()).toString("base64");
    },
  );
}
