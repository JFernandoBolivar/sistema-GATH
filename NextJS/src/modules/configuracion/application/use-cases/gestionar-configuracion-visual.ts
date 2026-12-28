/**
 * Casos de uso de Configuración Visual (Reglas R2, R4).
 */
import type { CampoLogo, RepoConfiguracionVisual } from "../../domain/ports/repo-configuracion-visual";
import type {
  ActualizarConfiguracionVisualInputDTO,
  ConfiguracionVisualDTO,
  VersionImagenCintilloDTO,
} from "../dtos/configuracion-visual-dto";

function aDTO(e: Awaited<ReturnType<RepoConfiguracionVisual["obtener"]>>): ConfiguracionVisualDTO {
  return {
    id: e.id,
    tipoCintillo: e.tipoCintillo,
    nombreEmpresa: e.nombreEmpresa,
    logoPrincipalClave: e.logoPrincipalClave,
    logoPrincipalUrl: e.logoPrincipalUrl,
    logoPrincipalPredeterminadoUrl: e.logoPrincipalPredeterminadoUrl,
    logoSecundarioClave: e.logoSecundarioClave,
    logoSecundarioUrl: e.logoSecundarioUrl,
    logoSecundarioPredeterminadoUrl: e.logoSecundarioPredeterminadoUrl,
    cintilloPieClave: e.cintilloPieClave,
    cintilloPieUrl: e.cintilloPieUrl,
    cintilloPiePredeterminadoUrl: e.cintilloPiePredeterminadoUrl,
    colorFondo: e.colorFondo,
    actualizadoPorId: e.actualizadoPorId,
    actualizadoEn: e.actualizadoEn,
    textosWeb: e.textosWeb,
    logoSistemaClave: e.logoSistemaClave,
    logoSistemaUrl: e.logoSistemaUrl,
    logoLoginClave: e.logoLoginClave,
    logoLoginUrl: e.logoLoginUrl,
    fondoLoginClave: e.fondoLoginClave,
    fondoLoginUrl: e.fondoLoginUrl,
    fondoDashboardClave: e.fondoDashboardClave,
    fondoDashboardUrl: e.fondoDashboardUrl,
    faviconClave: e.faviconClave,
    faviconUrl: e.faviconUrl,
    moduloAdminClave: e.moduloAdminClave,
    moduloAdminUrl: e.moduloAdminUrl,
    moduloTrabajadoresClave: e.moduloTrabajadoresClave,
    moduloTrabajadoresUrl: e.moduloTrabajadoresUrl,
    moduloCarnetizacionClave: e.moduloCarnetizacionClave,
    moduloCarnetizacionUrl: e.moduloCarnetizacionUrl,
    moduloAutogestionClave: e.moduloAutogestionClave,
    moduloAutogestionUrl: e.moduloAutogestionUrl,
  };
}

export async function obtenerConfiguracionVisual(repo: RepoConfiguracionVisual): Promise<ConfiguracionVisualDTO> {
  return aDTO(await repo.obtener());
}

export async function actualizarConfiguracionVisual(
  repo: RepoConfiguracionVisual,
  datos: ActualizarConfiguracionVisualInputDTO,
): Promise<ConfiguracionVisualDTO> {
  return aDTO(await repo.actualizar(datos));
}

export async function subirLogoConfiguracion(
  repo: RepoConfiguracionVisual,
  campo: CampoLogo,
  archivo: File,
): Promise<ConfiguracionVisualDTO> {
  return aDTO(await repo.subirLogo(campo, archivo));
}

export async function listarVersionesImagen(
  repo: RepoConfiguracionVisual,
  campo: CampoLogo,
): Promise<VersionImagenCintilloDTO[]> {
  const versiones = await repo.listarVersiones(campo);
  // Más reciente primero, sin depender del orden del servidor.
  return [...versiones].sort((a, b) => b.subidoEn.localeCompare(a.subidoEn));
}

export async function restaurarVersionImagen(
  repo: RepoConfiguracionVisual,
  campo: CampoLogo,
  versionId: string,
): Promise<ConfiguracionVisualDTO> {
  return aDTO(await repo.restaurarVersion(campo, versionId));
}

export async function restablecerLogoConfiguracion(
  repo: RepoConfiguracionVisual,
  campo: Parameters<RepoConfiguracionVisual["restablecerLogo"]>[0],
): Promise<ConfiguracionVisualDTO> {
  return aDTO(await repo.restablecerLogo(campo));
}
