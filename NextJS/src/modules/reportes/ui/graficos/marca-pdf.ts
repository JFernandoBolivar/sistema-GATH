/**
 * Identidad institucional para el PDF del panel: lee la Configuración Visual
 * (la misma que usan los PDF del backend) y devuelve los logos y el cintillo
 * de pie como data URLs. Si no hay imágenes configuradas se usan los assets
 * institucionales por defecto, igual que `core/infrastructure/pdf/pdf_components.py`.
 */
import { obtenerMarcaPdfAction } from "../../infrastructure/actions/marca-pdf-actions";

export interface MarcaPdf {
  tipoCintillo: "GENERICO" | "FIJO";
  nombreEmpresa: string | null;
  colorFondo: string | null;
  logoPrincipal: string | null;
  logoSecundario: string | null;
  cintilloPie: string | null;
}

const NOMBRE_EMPRESA_DEFECTO = "Comisión Nacional de Telecomunicaciones (CONATEL)";
const LOGO_PRINCIPAL_DEFECTO = "/marca/logo01.png";
const LOGO_SECUNDARIO_DEFECTO = "/marca/logo02.png";
const CINTILLO_DEFECTO = "/marca/cintillo2.png";

async function aDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const respuesta = await fetch(url, { credentials: "include", cache: "no-store" });
    if (!respuesta.ok) return null;
    const blob = await respuesta.blob();
    return await new Promise<string | null>((resolver) => {
      const lector = new FileReader();
      lector.onload = () => resolver(typeof lector.result === "string" ? lector.result : null);
      lector.onerror = () => resolver(null);
      lector.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function cargarMarcaPdf(): Promise<MarcaPdf> {
  const config = await obtenerMarcaPdfAction();
  const nombreEmpresa = config?.nombreEmpresa?.trim() || NOMBRE_EMPRESA_DEFECTO;

  if (config?.tipoCintillo === "GENERICO") {
    return {
      tipoCintillo: "GENERICO",
      nombreEmpresa,
      colorFondo: config.colorFondo ?? null,
      logoPrincipal: null,
      logoSecundario: null,
      cintilloPie: null,
    };
  }

  // Sin configuración legible se usan los mismos assets institucionales que
  // `core/infrastructure/pdf/pdf_components.py`.
  const [logoPrincipal, logoSecundario, cintilloPie] = await Promise.all([
    aDataUrl(config?.logoPrincipalUrl ?? LOGO_PRINCIPAL_DEFECTO),
    aDataUrl(config?.logoSecundarioUrl ?? LOGO_SECUNDARIO_DEFECTO),
    aDataUrl(config?.cintilloPieUrl ?? CINTILLO_DEFECTO),
  ]);

  return {
    tipoCintillo: "FIJO",
    nombreEmpresa,
    colorFondo: config?.colorFondo ?? null,
    logoPrincipal,
    logoSecundario,
    cintilloPie,
  };
}
