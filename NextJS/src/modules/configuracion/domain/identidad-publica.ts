/**
 * Identidad visual pública del sistema (login y shell). La consume el servidor
 * de Next.js; si Django no responde se usan los valores por defecto para que
 * la aplicación nunca se quede sin marca ni textos.
 */
export interface TextosIdentidad {
  nombreAplicacion: string;
  nombreInstitucion: string;
  tituloCabecera: string;
  subtituloCabecera: string;
  tituloBienvenida: string;
  textoBienvenida: string;
  tituloDashboard: string;
  subtituloDashboard: string;
  tituloNavegador: string;
  descripcionNavegador: string;
  tituloLogin: string;
  moduloAdminNombre: string;
  moduloAdminDescripcion: string;
  moduloAdminAlt: string;
  moduloTrabajadoresNombre: string;
  moduloTrabajadoresDescripcion: string;
  moduloTrabajadoresAlt: string;
  moduloCarnetizacionNombre: string;
  moduloCarnetizacionDescripcion: string;
  moduloCarnetizacionAlt: string;
  moduloAutogestionNombre: string;
  moduloAutogestionDescripcion: string;
  moduloAutogestionAlt: string;
}

export interface ImagenesIdentidad {
  logoSistema: string;
  logoLogin: string;
  fondoLogin: string;
  fondoDashboard: string;
  favicon: string;
  moduloAdmin: string;
  moduloTrabajadores: string;
  moduloCarnetizacion: string;
  moduloAutogestion: string;
}

export interface IdentidadPublica {
  textos: TextosIdentidad;
  imagenes: ImagenesIdentidad;
  version: string;
}

export const TEXTOS_IDENTIDAD_DEFECTO: TextosIdentidad = {
  nombreAplicacion: "GATH",
  nombreInstitucion: "CONATEL",
  tituloCabecera: "Gestión Administrativa de Talento Humano - GATH",
  subtituloCabecera: "Gestiona y Visualiza la Información de los Trabajadores en Conatel",
  tituloBienvenida: "Bienvenid@ a GATH",
  textoBienvenida: "Gestión y Visualización de la Información de los Trabajadores de CONATEL",
  tituloDashboard: "Sistema de Información Integral",
  subtituloDashboard: "Seleccione un módulo para acceder a sus funciones",
  tituloNavegador: "GATH - Gestión Administrativa de Talento Humano",
  descripcionNavegador: "Portal de gestión administrativa de talento humano de CONATEL.",
  tituloLogin: "Inicia Sesión Con Tus Credenciales",
  moduloAdminNombre: "Administración del sistema",
  moduloAdminDescripcion: "Usuarios, roles, permisos y configuración del sistema.",
  moduloAdminAlt: "Administración del sistema",
  moduloTrabajadoresNombre: "Gestión de Trabajadores",
  moduloTrabajadoresDescripcion: "Trabajadores, cargos, movimientos, reportes e ingreso de personal.",
  moduloTrabajadoresAlt: "Gestión de trabajadores",
  moduloCarnetizacionNombre: "Carnetización",
  moduloCarnetizacionDescripcion: "Emisión, plantillas y gestión de los carnets del personal.",
  moduloCarnetizacionAlt: "Sistema de carnetización",
  moduloAutogestionNombre: "Autogestión",
  moduloAutogestionDescripcion: "Tus datos, solicitudes de actualización, carnet y constancias.",
  moduloAutogestionAlt: "Autogestión de personal",
};

export const IMAGENES_IDENTIDAD_DEFECTO: ImagenesIdentidad = {
  logoSistema: "/logoOAC.png",
  logoLogin: "/logoLogin.png",
  fondoLogin: "/bg.jpg",
  fondoDashboard: "/bg.jpg",
  favicon: "/icons/favicon-32.png",
  moduloAdmin: "/images/departments/seguridad.jpg",
  moduloTrabajadores: "/images/departments/datos.jpg",
  moduloCarnetizacion: "/images/departments/carnetizacion.png",
  moduloAutogestion: "/images/departments/autogestion.svg",
};

export const IDENTIDAD_PUBLICA_DEFECTO: IdentidadPublica = {
  textos: TEXTOS_IDENTIDAD_DEFECTO,
  imagenes: IMAGENES_IDENTIDAD_DEFECTO,
  version: "0",
};

const MAPA_TEXTO_API: Record<string, keyof TextosIdentidad> = {
  nombre_aplicacion: "nombreAplicacion",
  nombre_institucion: "nombreInstitucion",
  titulo_cabecera: "tituloCabecera",
  subtitulo_cabecera: "subtituloCabecera",
  titulo_bienvenida: "tituloBienvenida",
  texto_bienvenida: "textoBienvenida",
  titulo_dashboard: "tituloDashboard",
  subtitulo_dashboard: "subtituloDashboard",
  titulo_navegador: "tituloNavegador",
  descripcion_navegador: "descripcionNavegador",
  titulo_login: "tituloLogin",
  modulo_admin_nombre: "moduloAdminNombre",
  modulo_admin_descripcion: "moduloAdminDescripcion",
  modulo_admin_alt: "moduloAdminAlt",
  modulo_trabajadores_nombre: "moduloTrabajadoresNombre",
  modulo_trabajadores_descripcion: "moduloTrabajadoresDescripcion",
  modulo_trabajadores_alt: "moduloTrabajadoresAlt",
  modulo_carnetizacion_nombre: "moduloCarnetizacionNombre",
  modulo_carnetizacion_descripcion: "moduloCarnetizacionDescripcion",
  modulo_carnetizacion_alt: "moduloCarnetizacionAlt",
  modulo_autogestion_nombre: "moduloAutogestionNombre",
  modulo_autogestion_descripcion: "moduloAutogestionDescripcion",
  modulo_autogestion_alt: "moduloAutogestionAlt",
};

const MAPA_IMAGEN_API: Record<string, keyof ImagenesIdentidad> = {
  logo_sistema_url: "logoSistema",
  logo_login_url: "logoLogin",
  fondo_login_url: "fondoLogin",
  fondo_dashboard_url: "fondoDashboard",
  favicon_url: "favicon",
  modulo_admin_url: "moduloAdmin",
  modulo_trabajadores_url: "moduloTrabajadores",
  modulo_carnetizacion_url: "moduloCarnetizacion",
  modulo_autogestion_url: "moduloAutogestion",
};

/** Convierte la respuesta (snake_case) en la identidad tipada, con fallbacks. */
export function identidadDesdeApi(data: unknown): IdentidadPublica {
  if (!data || typeof data !== "object") return IDENTIDAD_PUBLICA_DEFECTO;
  const raiz = data as { textos_web?: Record<string, unknown>; imagenes?: Record<string, unknown>; actualizado_en?: string | null };
  const textos = { ...TEXTOS_IDENTIDAD_DEFECTO };
  for (const [api, key] of Object.entries(MAPA_TEXTO_API)) {
    const valor = raiz.textos_web?.[api];
    if (typeof valor === "string" && valor.trim()) textos[key] = valor;
  }
  const imagenes = { ...IMAGENES_IDENTIDAD_DEFECTO };
  for (const [api, key] of Object.entries(MAPA_IMAGEN_API)) {
    const valor = raiz.imagenes?.[api];
    if (typeof valor === "string" && valor) imagenes[key] = valor;
  }
  return { textos, imagenes, version: raiz.actualizado_en ?? "0" };
}

/** Añade versión a URLs de imagen personalizadas para invalidar caché tras un cambio. */
export function urlVersionada(url: string, version: string): string {
  if (!version || version === "0" || !url.startsWith("/api/")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`;
}

