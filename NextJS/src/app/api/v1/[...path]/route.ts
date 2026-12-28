import { NextRequest, NextResponse } from "next/server";

import { refreshTokens } from "@/lib/api-client";
import { DJANGO_API_SERVER } from "@/shared/commons/api";

/**
 * Proxy de lectura en tiempo de ejecución para archivos que el backend sirve
 * con streaming autenticado (logos de configuración visual, fotos de personal,
 * documentos de familiares, de punto de cuenta y soportes de autogestión). El navegador nunca recibe
 * URLs del almacén de objetos: pide estas rutas al mismo origen y este handler
 * las reenvía a Django con la cookie `dj_access` como `Authorization: Bearer`
 * (`CookieJWTAuthentication` acepta ambos). Solo GET y solo prefijos de la
 * lista blanca: no es un proxy genérico del backend.
 */
const RUTAS_PERMITIDAS: readonly RegExp[] = [
  /^configuracion\/visual\/logo\/(logo-principal|logo-secundario|cintillo-pie|logo-sistema|logo-login|fondo-login|fondo-dashboard|favicon|modulo-admin|modulo-trabajadores|modulo-carnetizacion|modulo-autogestion)\/?$/,
  /^configuracion\/identidad\/archivo\/(logo-sistema|logo-login|fondo-login|fondo-dashboard|favicon|modulo-admin|modulo-trabajadores|modulo-carnetizacion|modulo-autogestion)\/?$/,
  // Assets de respaldo que usa el PDF cuando aún no se ha cargado una imagen.
  /^configuracion\/visual\/logo\/(logo-principal|logo-secundario|cintillo-pie)\/predeterminado\/?$/,
  // Miniaturas de «Versiones anteriores» del cintillo (Django exige sesión).
  /^configuracion\/visual\/logo\/(logo-principal|logo-secundario|cintillo-pie|logo-sistema|logo-login|fondo-login|fondo-dashboard|favicon|modulo-admin|modulo-trabajadores|modulo-carnetizacion|modulo-autogestion)\/versiones\/[0-9a-f-]{36}\/?$/,
  /^personal\/[^/]+\/foto\/?$/,
  /^familiares\/[^/]+\/documentos\/[^/]+\/archivo\/?$/,
  /^carnetizacion\/plantillas\/\d+\/imagen\/?$/,
  /^carnetizacion\/biblioteca\/[^/]+\/archivo\/?$/,
  // QR de la credencial para la vista móvil de Mi carnet (O45-A).
  /^carnetizacion\/public\/qr\/[^/]+\/imagen\/?$/,
  // PNG del carnet vigente del usuario autenticado (Zero-IDOR: Django usa request.user).
  /^autogestion\/mi-carnet\/vista-previa\/?$/,
  /^puntocuenta\/[^/]+\/documento\/archivo\/?$/,
  // Soportes de las solicitudes de actualización de datos (Django valida dueño o Bienestar).
  /^autogestion\/soportes\/[0-9a-f-]{36}\/archivo\/?$/,
  // Foto de carnet del postulante para Captación (Django exige el permiso de la bandeja; sin caché).
  // Páginas (PNG) del PDF de fondo de una plantilla de documentos (Django exige el permiso de lectura).
  /^documentos\/plantillas\/[0-9a-f-]{36}\/fondo\/paginas\/\d+\/?$/,
  /^postulacion\/expedientes\/[0-9a-f-]{36}\/foto\/?$/,
];

// Cabeceras de la respuesta original que se propagan al navegador.
const CABECERAS_RESPUESTA = [
  "content-type",
  "content-length",
  "content-disposition",
  "cache-control",
  "etag",
  "last-modified",
  // B-8: el navegador recibe el archivo a través de este proxy; sin estas
  // cabeceras se perderían el no-sniffing y el CSP del SVG saneado.
  "x-content-type-options",
  "content-security-policy",
] as const;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await params;
  const ruta = path.join("/");

  // Rechaza traversal y segmentos vacíos antes de comparar con la lista blanca.
  if (path.some((s) => s === "" || s === "." || s === "..")) {
    return NextResponse.json({ detail: "Ruta no permitida." }, { status: 404 });
  }
  if (!RUTAS_PERMITIDAS.some((re) => re.test(ruta))) {
    return NextResponse.json({ detail: "Ruta no permitida." }, { status: 404 });
  }

  // Los assets de la identidad web se sirven sin sesión (login público). El
  // resto exige token y se reenvía como Bearer.
  const esPublico = ruta.startsWith("configuracion/identidad/archivo/");
  let token = req.cookies.get("dj_access")?.value;
  if (!esPublico && !token) {
    try {
      token = (await refreshTokens()) ?? undefined;
    } catch {
      token = undefined;
    }
  }
  if (!esPublico && !token) {
    return NextResponse.json({ detail: "No autenticado." }, { status: 401 });
  }

  const destino = `${DJANGO_API_SERVER}api/v1/${path.map(encodeURIComponent).join("/")}${
    path.length ? "/" : ""
  }${req.nextUrl.search}`;

  const pedirAlBackend = async (accessToken?: string): Promise<Response> =>
    fetch(destino, {
      method: "GET",
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      cache: "no-store",
      redirect: "manual",
    });

  let upstream: Response;
  try {
    upstream = await pedirAlBackend(token);
  } catch {
    return NextResponse.json({ detail: "Servicio no disponible." }, { status: 502 });
  }

  // El access token pudo vencer entre peticiones: se renueva una vez y se reintenta.
  if (upstream.status === 401) {
    try {
      const renovado = await refreshTokens();
      if (renovado) {
        try {
          upstream = await pedirAlBackend(renovado);
        } catch {
          return NextResponse.json({ detail: "Servicio no disponible." }, { status: 502 });
        }
      }
    } catch {
      // Falla temporal al renovar: se conserva la respuesta 401 original.
    }
  }

  const headers = new Headers();
  for (const nombre of CABECERAS_RESPUESTA) {
    const valor = upstream.headers.get(nombre);
    if (valor) headers.set(nombre, valor);
  }
  // Recurso autenticado: nunca cacheable por intermediarios compartidos.
  if (!headers.has("cache-control")) headers.set("cache-control", "private, no-store");

  return new Response(upstream.body, { status: upstream.status, headers });
}
