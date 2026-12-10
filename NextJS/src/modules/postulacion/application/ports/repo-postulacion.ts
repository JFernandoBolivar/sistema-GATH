import type { ValoresVentana1 } from "../../domain/ventana1";
import type { DocumentoExpedienteDTO } from "@/modules/documentos/domain/lib/documentos-expediente";
import type { CatalogosVentana2 } from "../../domain/ventana2";
import type { EnlaceValidoDTO, EnvioDTO, MiExpedienteDTO, SesionInvitadoDTO, Ventana2DTO, CargosPostulanteDTO, PostulacionSeleccionDTO } from "../dtos/postulacion-dto";

/** Puerto del backend de postulación. Todo método recibe el token de Django del postulante. */
export interface RepoPostulacion {
  /** Enlace de activación (público, sin token de sesión): valida sin consumirlo. */
  validarEnlace(tokenEnlace: string): Promise<EnlaceValidoDTO>;
  /** Fija la contraseña con el enlace y la cédula (segundo factor). Un solo uso. */
  activarEnlace(tokenEnlace: string, cedula: string, claveNueva: string): Promise<void>;
  obtenerMiExpediente(token: string): Promise<MiExpedienteDTO>;
  guardarBorrador(token: string, valores: ValoresVentana1): Promise<MiExpedienteDTO>;
  enviar(token: string): Promise<EnvioDTO>;
  cambiarClave(token: string, claveActual: string, claveNueva: string): Promise<SesionInvitadoDTO>;
  obtenerVentana2(token: string): Promise<Ventana2DTO>;
  /** Guarda UNA o varias secciones del borrador de la Ventana 2 (las enviadas reemplazan a las guardadas). */
  guardarVentana2(token: string, cuerpo: Record<string, unknown>): Promise<Ventana2DTO>;
  catalogosVentana2(token: string, estadoId?: number, municipioId?: number): Promise<CatalogosVentana2>;
  /** Documentos de la Ventana 2 con su estado, sus campos propios y mis valores. */
  listarDocumentos(token: string): Promise<DocumentoExpedienteDTO[]>;
  /** Guarda los campos propios de UN documento; `firmaInvalidada` avisa si el cambio deshizo la firma. */
  guardarCamposDocumento(token: string, codigo: string, valores: Record<string, string>): Promise<DocumentoExpedienteDTO>;
  /** Firma por clic de conformidad (`acepto` = la casilla). */
  firmarDocumento(token: string, codigo: string, acepto: boolean): Promise<DocumentoExpedienteDTO>;
  /** Cargos del período del expediente y la selección actual (A4). */
  misCargos(token: string): Promise<CargosPostulanteDTO>;
  /** El postulante elige principal y alternativas, si el período lo permite. */
  guardarMisCargos(token: string, principalId: string, alternativasIds: string[]): Promise<PostulacionSeleccionDTO[]>;
}
