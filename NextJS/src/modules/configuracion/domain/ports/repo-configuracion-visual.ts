/**
 * Puerto del Repositorio de Configuración Visual (Reglas R1, R4).
 */
import type { ConfiguracionVisual, TipoCintillo, VersionImagenCintillo } from "../entities/configuracion-visual";

import type { CampoImagenConfiguracion } from "../entities/configuracion-visual";

export type CampoLogo = CampoImagenConfiguracion;

export interface ActualizarConfiguracionVisualInput {
  tipoCintillo?: TipoCintillo;
  nombreEmpresa?: string | null;
  colorFondo?: string | null;
  textosWeb?: Record<string, string>;
}

export interface RepoConfiguracionVisual {
  obtener(): Promise<ConfiguracionVisual>;
  actualizar(datos: ActualizarConfiguracionVisualInput): Promise<ConfiguracionVisual>;
  subirLogo(campo: CampoLogo, archivo: File): Promise<ConfiguracionVisual>;
  listarVersiones(campo: CampoLogo): Promise<VersionImagenCintillo[]>;
  restaurarVersion(campo: CampoLogo, versionId: string): Promise<ConfiguracionVisual>;
  restablecerLogo(campo: CampoLogo): Promise<ConfiguracionVisual>;
}
