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

/** Reduce y recomprime la imagen para que el PDF no cargue PNG de ~1 MB por página. */
function optimizarImagen(
  dataUrl: string,
  maxAncho: number,
  maxAlto: number,
  tipo: "image/png" | "image/jpeg",
): Promise<string | null> {
  return new Promise((resolver) => {
    const imagen = new Image();
    imagen.onload = () => {
      const escala = Math.min(1, maxAncho / imagen.naturalWidth, maxAlto / imagen.naturalHeight);
      const ancho = Math.max(1, Math.round(imagen.naturalWidth * escala));
      const alto = Math.max(1, Math.round(imagen.naturalHeight * escala));
      const lienzo = document.createElement("canvas");
      lienzo.width = ancho;
      lienzo.height = alto;
      const contexto = lienzo.getContext("2d");
      if (!contexto) {
        resolver(dataUrl);
        return;
      }
      if (tipo === "image/jpeg") {
        contexto.fillStyle = "#ffffff";
        contexto.fillRect(0, 0, ancho, alto);
      }
      contexto.drawImage(imagen, 0, 0, ancho, alto);
      resolver(lienzo.toDataURL(tipo, 0.85));
    };
    imagen.onerror = () => resolver(null);
    imagen.src = dataUrl;
  });
}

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
  const [principalBruto, secundarioBruto, cintilloBruto] = await Promise.all([
    aDataUrl(config?.logoPrincipalUrl ?? LOGO_PRINCIPAL_DEFECTO),
    aDataUrl(config?.logoSecundarioUrl ?? LOGO_SECUNDARIO_DEFECTO),
    aDataUrl(config?.cintilloPieUrl ?? CINTILLO_DEFECTO),
  ]);
  const [logoPrincipal, logoSecundario, cintilloPie] = await Promise.all([
    principalBruto ? optimizarImagen(principalBruto, 600, 240, "image/jpeg") : null,
    secundarioBruto ? optimizarImagen(secundarioBruto, 320, 240, "image/jpeg") : null,
    cintilloBruto ? optimizarImagen(cintilloBruto, 1400, 320, "image/jpeg") : null,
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
