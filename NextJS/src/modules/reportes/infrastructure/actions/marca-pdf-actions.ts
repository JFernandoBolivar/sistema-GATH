"use server";

/**
 * Identidad visual para el PDF del panel. La configuración solo es legible
 * desde el servidor (el cliente HTTP usa `next/headers`), así que se expone
 * como Server Action y el navegador descarga las imágenes por el proxy.
 */
import { configuracionApi } from "@/modules/configuracion/infrastructure/http/configuracion-api";

export interface MarcaPdfDTO {
  tipoCintillo: "GENERICO" | "FIJO";
  nombreEmpresa: string | null;
  colorFondo: string | null;
  logoPrincipalUrl: string | null;
  logoSecundarioUrl: string | null;
  cintilloPieUrl: string | null;
}

export async function obtenerMarcaPdfAction(): Promise<MarcaPdfDTO | null> {
  try {
    const envelope = await configuracionApi.obtener();
    const data = envelope.data;
    return {
      tipoCintillo: data.tipo_cintillo === "GENERICO" ? "GENERICO" : "FIJO",
      nombreEmpresa: data.nombre_empresa ?? null,
      colorFondo: data.color_fondo ?? null,
      logoPrincipalUrl: data.logo_principal_url ?? null,
      logoSecundarioUrl: data.logo_secundario_url ?? null,
      cintilloPieUrl: data.cintillo_pie_url ?? null,
    };
  } catch {
    // Sin configuración legible: el PDF cae a los assets institucionales.
    return null;
  }
}
