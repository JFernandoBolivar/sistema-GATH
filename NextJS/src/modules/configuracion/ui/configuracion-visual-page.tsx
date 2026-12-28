"use client";

/**
 * «Identidad visual»: pantalla única con dos pestañas.
 * - Sistema: textos e imágenes que alimentan login, shell, dashboard y módulos.
 * - Documentos PDF: modalidad, vista previa y 3 imágenes del cintillo.
 * El formulario se organiza por pasos (General, Inicio, Módulos, Imágenes) y
 * mantiene una vista previa en vivo para que el cambio sea comprensible.
 */
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileCheck2,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutTemplate,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Type,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import PageLayout from "@/components/layout/page-layout";
import { Button } from "@/shared/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Input } from "@/shared/ui/components/input";
import { Badge } from "@/components/ui/badge";
import { RUTA_CONFIGURACION } from "@/shared/lib/administracion-sistema";

import type { ConfiguracionVisualDTO } from "../application/dtos/configuracion-visual-dto";
import {
  actualizarConfiguracionVisualAction,
  getConfiguracionVisualAction,
} from "../infrastructure/actions/configuracion-actions";
import {
  actualizarConfiguracionVisualSchema,
  type ActualizarConfiguracionVisualFormType,
} from "./schema/schema-configuracion-visual";
import { CampoLogoUpload } from "./components/campo-logo";

type Pestana = "sistema" | "pdf";
type Paso = "general" | "inicio" | "modulos" | "imagenes";

type ValoresFormulario = ActualizarConfiguracionVisualFormType & {
  textosWeb: Record<string, string>;
};

const TEXTOS_WEB_DEFECTO: Record<string, string> = {
  nombre_aplicacion: "GATH",
  nombre_institucion: "CONATEL",
  titulo_cabecera: "Gestión Administrativa de Talento Humano - GATH",
  subtitulo_cabecera: "Gestiona y Visualiza la Información de los Trabajadores en Conatel",
  titulo_bienvenida: "Bienvenid@ a GATH",
  texto_bienvenida: "Gestión y Visualización de la Información de los Trabajadores de CONATEL",
  titulo_dashboard: "Sistema de Información Integral",
  subtitulo_dashboard: "Seleccione un módulo para acceder a sus funciones",
  titulo_navegador: "GATH - Gestión Administrativa de Talento Humano",
  descripcion_navegador: "Portal de gestión administrativa de talento humano de CONATEL.",
  titulo_login: "Inicia Sesión Con Tus Credenciales",
  modulo_admin_nombre: "Administración del sistema",
  modulo_admin_descripcion: "Usuarios, roles, permisos y configuración del sistema.",
  modulo_admin_alt: "Administración del sistema",
  modulo_trabajadores_nombre: "Gestión de Trabajadores",
  modulo_trabajadores_descripcion: "Trabajadores, cargos, movimientos, reportes e ingreso de personal.",
  modulo_trabajadores_alt: "Gestión de trabajadores",
  modulo_carnetizacion_nombre: "Carnetización",
  modulo_carnetizacion_descripcion: "Emisión, plantillas y gestión de los carnets del personal.",
  modulo_carnetizacion_alt: "Sistema de carnetización",
  modulo_autogestion_nombre: "Autogestión",
  modulo_autogestion_descripcion: "Tus datos, solicitudes de actualización, carnet y constancias.",
  modulo_autogestion_alt: "Autogestión de personal",
};

const PASOS: Array<{ id: Paso; label: string; descripcion: string }> = [
  { id: "general", label: "General", descripcion: "Nombre, cabecera, navegador y login." },
  { id: "inicio", label: "Inicio", descripcion: "Dashboard y bienvenida." },
  { id: "modulos", label: "Módulos", descripcion: "Tarjetas del dashboard." },
  { id: "imagenes", label: "Imágenes", descripcion: "Logos, fondos y tarjetas." },
];

const CAMPOS_GENERAL: Array<{ name: string; label: string; ayuda?: string; max: number; full?: boolean }> = [
  { name: "nombre_aplicacion", label: "Nombre de la aplicación", ayuda: "Puede incluir números y símbolos, por ejemplo: GATH 2.0.", max: 40 },
  { name: "nombre_institucion", label: "Nombre de la institución", ayuda: "Ej. CONATEL o Comisión Nacional de Telecomunicaciones.", max: 80 },
  { name: "titulo_cabecera", label: "Título de la cabecera", ayuda: "Se muestra en la barra superior de todos los módulos.", max: 100, full: true },
  { name: "subtitulo_cabecera", label: "Subtítulo de la cabecera", max: 180, full: true },
  { name: "titulo_login", label: "Título del formulario de login", max: 100 },
  { name: "titulo_navegador", label: "Título de la pestaña del navegador", max: 120, full: true },
  { name: "descripcion_navegador", label: "Descripción para buscadores", max: 240, full: true },
];

const CAMPOS_INICIO: Array<{ name: string; label: string; ayuda?: string; max: number; full?: boolean }> = [
  { name: "titulo_dashboard", label: "Título del dashboard", ayuda: "Encabezado del selector de módulos.", max: 100 },
  { name: "subtitulo_dashboard", label: "Subtítulo del dashboard", max: 180, full: true },
  { name: "titulo_bienvenida", label: "Título de bienvenida", ayuda: "Ej. Bienvenid@ a GATH.", max: 120 },
  { name: "texto_bienvenida", label: "Texto de bienvenida", max: 240, full: true },
];

const MODULOS_CONFIG = [
  { prefijo: "modulo_admin", etiqueta: "Administración del sistema", campo: "modulo_admin_clave", imagenRespaldo: "/images/departments/seguridad.jpg", urlKey: "moduloAdminUrl" },
  { prefijo: "modulo_trabajadores", etiqueta: "Gestión de Trabajadores", campo: "modulo_trabajadores_clave", imagenRespaldo: "/images/departments/datos.jpg", urlKey: "moduloTrabajadoresUrl" },
  { prefijo: "modulo_carnetizacion", etiqueta: "Carnetización", campo: "modulo_carnetizacion_clave", imagenRespaldo: "/images/departments/carnetizacion.png", urlKey: "moduloCarnetizacionUrl" },
  { prefijo: "modulo_autogestion", etiqueta: "Autogestión", campo: "modulo_autogestion_clave", imagenRespaldo: "/images/departments/autogestion.svg", urlKey: "moduloAutogestionUrl" },
] as const;

const IMAGENES_WEB = [
  { campo: "logo_sistema_clave", etiqueta: "Logo del sistema", descripcion: "Se muestra en la barra lateral y cabeceras.", urlKey: "logoSistemaUrl", respaldo: "/logoOAC.png" },
  { campo: "logo_login_clave", etiqueta: "Logo o imagen del login", descripcion: "Panel visual del login, recuperación y restablecimiento.", urlKey: "logoLoginUrl", respaldo: "/logoLogin.png" },
  { campo: "fondo_login_clave", etiqueta: "Fondo del login", descripcion: "Imagen de fondo de las pantallas de acceso.", urlKey: "fondoLoginUrl", respaldo: "/bg.jpg" },
  { campo: "fondo_dashboard_clave", etiqueta: "Fondo del dashboard", descripcion: "Fondo del selector de módulos.", urlKey: "fondoDashboardUrl", respaldo: "/bg.jpg" },
  { campo: "favicon_clave", etiqueta: "Favicon", descripcion: "Icono de la pestaña. Debe ser cuadrado.", urlKey: "faviconUrl", respaldo: "/icons/favicon-32.png" },
] as const;

export default function ConfiguracionVisualPage() {
  const router = useRouter();
  const [config, setConfig] = useState<ConfiguracionVisualDTO | null>(null);
  const [cargando, setCargando] = useState(true);
  const [pestana, setPestana] = useState<Pestana>("sistema");
  const [paso, setPaso] = useState<Paso>("general");
  const [revisionVisual, setRevisionVisual] = useState(0);
  const [isPending, startTransition] = useTransition();

  const urlVigente = (url: string) => `${url}${url.includes("?") ? "&" : "?"}v=${revisionVisual}`;
  const urlPrincipal = config?.logoPrincipalUrl ?? config?.logoPrincipalPredeterminadoUrl ?? null;
  const urlSecundario = config?.logoSecundarioUrl ?? config?.logoSecundarioPredeterminadoUrl ?? null;
  const urlPie = config?.cintilloPieUrl ?? config?.cintilloPiePredeterminadoUrl ?? null;

  const form = useForm<ValoresFormulario>({
    resolver: zodResolver(actualizarConfiguracionVisualSchema) as never,
    mode: "onChange",
    defaultValues: { tipoCintillo: "FIJO", colorFondo: "", textosWeb: TEXTOS_WEB_DEFECTO },
  });

  useEffect(() => {
    getConfiguracionVisualAction()
      .then((dto) => {
        setConfig(dto);
        form.reset({
          tipoCintillo: dto.tipoCintillo,
          colorFondo: dto.colorFondo ?? "",
          textosWeb: { ...TEXTOS_WEB_DEFECTO, ...dto.textosWeb },
        });
      })
      .finally(() => setCargando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tipoCintillo = form.watch("tipoCintillo") ?? "FIJO";
  const esGenerico = tipoCintillo === "GENERICO";
  const textosObservados = (form.watch("textosWeb") ?? TEXTOS_WEB_DEFECTO) as Record<string, string>;
  const errores = form.formState.errors as Record<string, unknown>;

  const urlDeCampo = (key: string): string | null => {
    const valor = (config as unknown as Record<string, unknown> | null)?.[key];
    return typeof valor === "string" ? valor : null;
  };

  const onSeleccionarTipo = (nuevoTipo: "GENERICO" | "FIJO") => {
    form.setValue("tipoCintillo", nuevoTipo, { shouldValidate: true, shouldDirty: true });
  };

  const onGuardar = (data: ValoresFormulario) => {
    startTransition(async () => {
      const resultado = await actualizarConfiguracionVisualAction({
        tipoCintillo: data.tipoCintillo,
        colorFondo: esGenerico ? null : data.colorFondo || null,
        textosWeb: data.textosWeb,
      });
      if (resultado && typeof resultado === "object" && "error" in resultado) {
        toast.error((resultado as { error: string }).error || "No fue posible guardar la configuración.");
        return;
      }
      const guardada = resultado as ConfiguracionVisualDTO;
      setConfig(guardada);
      form.reset({
        tipoCintillo: guardada.tipoCintillo,
        colorFondo: guardada.colorFondo ?? "",
        textosWeb: { ...TEXTOS_WEB_DEFECTO, ...guardada.textosWeb },
      });
      router.refresh();
      toast.success("Identidad visual actualizada correctamente.");
    });
  };

  const refrescarConfig = (cfg: ConfiguracionVisualDTO) => {
    setConfig(cfg);
    setRevisionVisual((valor) => valor + 1);
    router.refresh();
  };

  const descartar = () => {
    if (!config) return;
    form.reset({
      tipoCintillo: config.tipoCintillo,
      colorFondo: config.colorFondo ?? "",
      textosWeb: { ...TEXTOS_WEB_DEFECTO, ...config.textosWeb },
    });
    toast.info("Cambios descartados.");
  };

  const erroresTexto = errores.textosWeb as Record<string, { message?: string }> | undefined;
  const errorVisible = erroresTexto
    ? (Object.values(erroresTexto).find((item) => item?.message)?.message ?? null)
    : null;
  const guardarDeshabilitado = isPending || !form.formState.isDirty || Boolean(errorVisible);

  if (cargando) {
    return (
      <PageLayout>
        <div className="flex items-center justify-center gap-3 py-24 text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-primary" />
          Cargando identidad visual…
        </div>
      </PageLayout>
    );
  }

  const renderCampo = (campo: { name: string; label: string; ayuda?: string; max: number; full?: boolean }) => {
    const error = (errores.textosWeb as Record<string, { message?: string }> | undefined)?.[campo.name]?.message;
    const id = `identidad-${campo.name}`;
    const valor = textosObservados[campo.name] ?? "";
    return (
      <div key={campo.name} className={`grid gap-1.5 ${campo.full ? "sm:col-span-2" : ""}`}>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="text-sm font-medium text-foreground">{campo.label}</label>
          <span className="text-[11px] tabular-nums text-muted-foreground">{valor.length}/{campo.max}</span>
        </div>
        <Input
          id={id}
          {...form.register(`textosWeb.${campo.name}` as const)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : campo.ayuda ? `${id}-ayuda` : undefined}
          maxLength={campo.max}
        />
        {error ? (
          <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">{error}</p>
        ) : campo.ayuda ? (
          <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">{campo.ayuda}</p>
        ) : null}
      </div>
    );
  };

  return (
    <PageLayout>
      <div className="space-y-5">
        {/* Cabecera */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={RUTA_CONFIGURACION}
            className="group inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:border-border-control hover:bg-muted"
          >
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
            Volver a Configuración
          </Link>
          <Badge variant={esGenerico ? "secondary" : "default"} className="min-h-7 px-3 text-xs">
            PDF · {esGenerico ? "Modo Genérico" : "Modo Institucional"}
          </Badge>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Identidad visual</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Personaliza los textos e imágenes que ve el usuario en el login, la cabecera, el dashboard y los módulos, y mantén tus documentos PDF en la segunda pestaña.
            </p>
          </div>
          {pestana === "sistema" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={descartar} disabled={isPending || !form.formState.isDirty}>
                <RotateCcw className="size-4" aria-hidden />
                Descartar
              </Button>
              <Button type="submit" form="form-identidad" disabled={guardarDeshabilitado}>
                {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
                Guardar cambios
              </Button>
            </div>
          )}
        </div>

        {/* Pestañas principales */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border">
          <div role="tablist" aria-label="Secciones de identidad visual" className="flex items-center gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "sistema"}
              onClick={() => setPestana("sistema")}
              className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition-colors ${pestana === "sistema" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              <LayoutTemplate className="size-4" aria-hidden /> Sistema
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "pdf"}
              onClick={() => setPestana("pdf")}
              className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition-colors ${pestana === "pdf" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              <FileCheck2 className="size-4" aria-hidden /> Documentos PDF
            </button>
          </div>
          {errorVisible && (
            <p role="alert" className="py-2 text-xs font-medium text-destructive">{errorVisible}</p>
          )}
        </div>

        {pestana === "sistema" && (
          <form id="form-identidad" onSubmit={form.handleSubmit(onGuardar)} noValidate>
            <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Pasos de identidad del sistema">
              {PASOS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={paso === item.id}
                  onClick={() => setPaso(item.id)}
                  className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3.5 text-left text-sm font-semibold transition-colors ${paso === item.id ? "border-primary bg-primary/5 text-foreground" : "border-border bg-card text-muted-foreground hover:border-border-control hover:text-foreground"}`}
                >
                  <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${paso === item.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{index + 1}</span>
                  {item.label}
                </button>
              ))}
              <p className="flex items-center px-1 text-xs text-muted-foreground">{PASOS.find((item) => item.id === paso)?.descripcion}</p>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-5">
                {paso === "general" && (
                  <Card className="border-border shadow-xs">
                    <CardHeader className="pb-4">
                      <CardTitle className="flex items-center gap-2 text-base"><Type className="size-4.5 text-primary" aria-hidden /> Identidad general</CardTitle>
                      <CardDescription>Nombre de la aplicación, cabecera y textos del navegador. Se admiten letras, números y puntuación habitual; no se permite HTML.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">{CAMPOS_GENERAL.map(renderCampo)}</CardContent>
                  </Card>
                )}

                {paso === "inicio" && (
                  <Card className="border-border shadow-xs">
                    <CardHeader className="pb-4">
                      <CardTitle className="flex items-center gap-2 text-base"><LayoutTemplate className="size-4.5 text-primary" aria-hidden /> Dashboard y bienvenida</CardTitle>
                      <CardDescription>Encabezado del selector de módulos y saludo de la pantalla de inicio.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">{CAMPOS_INICIO.map(renderCampo)}</CardContent>
                  </Card>
                )}

                {paso === "modulos" && (
                  <div className="space-y-4">
                    {MODULOS_CONFIG.map((modulo) => (
                      <Card key={modulo.prefijo} className="border-border shadow-xs">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-sm">{modulo.etiqueta}</CardTitle>
                          <CardDescription>Texto visible en la tarjeta del dashboard. El enlace y los permisos internos no cambian.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                          {(["nombre", "descripcion", "alt"] as const).map((sufijo) => {
                            const name = `${modulo.prefijo}_${sufijo}`;
                            const label = sufijo === "nombre" ? "Nombre visible" : sufijo === "descripcion" ? "Descripción" : "Texto alternativo de la imagen";
                            const min = sufijo === "nombre" ? 2 : sufijo === "descripcion" ? 3 : 2;
                            const max = sufijo === "descripcion" ? 180 : sufijo === "alt" ? 125 : 60;
                            return renderCampo({ name, label, max, full: sufijo === "descripcion", ayuda: sufijo === "alt" ? `Obligatorio para accesibilidad (${min}-${max} caracteres).` : undefined });
                          })}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {paso === "imagenes" && (
                  <>
                    <Card className="border-border shadow-xs">
                      <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base"><ImageIcon className="size-4.5 text-primary" aria-hidden /> Marca y pantallas</CardTitle>
                        <CardDescription>PNG, JPG o WebP de hasta 5 MB. Cada imagen se valida por formato, tamaño y proporción; puedes reemplazarla, ver versiones o restablecer la predeterminada.</CardDescription>
                      </CardHeader>
                      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {IMAGENES_WEB.map((imagen) => (
                          <CampoLogoUpload
                            key={imagen.campo}
                            campo={imagen.campo}
                            etiqueta={imagen.etiqueta}
                            descripcion={imagen.descripcion}
                            urlActual={urlDeCampo(imagen.urlKey)}
                            urlRespaldo={imagen.respaldo}
                            predeterminado={!urlDeCampo(imagen.urlKey)}
                            onSubido={refrescarConfig}
                          />
                        ))}
                      </CardContent>
                    </Card>
                    <Card className="border-border shadow-xs">
                      <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2 text-base"><Layers className="size-4.5 text-primary" aria-hidden /> Imágenes de las tarjetas de módulos</CardTitle>
                        <CardDescription>Se muestran en el dashboard. Usa imágenes horizontales (proporción recomendada entre 0,5:1 y 2,5:1).</CardDescription>
                      </CardHeader>
                      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                        {MODULOS_CONFIG.map((modulo) => (
                          <CampoLogoUpload
                            key={modulo.campo}
                            campo={modulo.campo}
                            etiqueta={modulo.etiqueta}
                            descripcion="Imagen de la tarjeta del módulo."
                            urlActual={urlDeCampo(modulo.urlKey)}
                            urlRespaldo={modulo.imagenRespaldo}
                            predeterminado={!urlDeCampo(modulo.urlKey)}
                            onSubido={refrescarConfig}
                          />
                        ))}
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>

              {/* Vista previa en vivo */}
              <aside className="lg:sticky lg:top-4" aria-label="Vista previa de la identidad">
                <Card className="overflow-hidden border-border shadow-xs">
                  <CardHeader className="border-b bg-muted/30 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm">Vista previa en vivo</CardTitle>
                      <Badge variant="secondary" className="text-[10px]">Se actualiza al escribir</Badge>
                    </div>
                    <CardDescription>Así se verán la cabecera, tu espacio y el login.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 p-4">
                    <div className="overflow-hidden rounded-xl border border-border bg-background">
                      <div className="flex items-center gap-2 border-b border-border bg-card px-3 py-2">
                        <div className="flex h-8 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-white p-1">
                          {/* eslint-disable-next-line @next/next/no-img-element -- vista previa */}
                          <img src={urlDeCampo("logoSistemaUrl") ?? "/logoOAC.png"} alt="" className="max-h-full max-w-full object-contain" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">{textosObservados.titulo_cabecera}</p>
                          <p className="truncate text-[10px] text-muted-foreground">{textosObservados.subtitulo_cabecera}</p>
                        </div>
                      </div>
                      <div className="space-y-2 p-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-primary">Mi espacio</p>
                          <p className="mt-0.5 text-sm font-bold tracking-tight text-foreground">{textosObservados.titulo_bienvenida}</p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{textosObservados.texto_bienvenida}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {MODULOS_CONFIG.slice(0, 4).map((modulo) => (
                            <div key={modulo.prefijo} className="rounded-lg border border-border bg-card p-2">
                              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa */}
                              <img src={urlDeCampo(modulo.urlKey) ?? modulo.imagenRespaldo} alt="" className="h-10 w-full rounded object-contain" />
                              <p className="mt-1 truncate text-[10px] font-semibold text-foreground">{textosObservados[`${modulo.prefijo}_nombre`]}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Login</p>
                      <p className="mt-1 text-sm font-bold tracking-tight text-foreground">{textosObservados.titulo_login}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{textosObservados.nombre_aplicacion} · {textosObservados.nombre_institucion}</p>
                    </div>
                    <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                      <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                      Las imágenes se aplican al subirlas; los textos se aplican con «Guardar cambios».
                    </p>
                  </CardContent>
                </Card>
              </aside>
            </div>
          </form>
        )}

        {pestana === "pdf" && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-5">
              <Card className="border-border shadow-xs">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <LayoutTemplate className="size-4.5 text-primary" aria-hidden /> Modalidad de cintillo para documentos PDF
                  </CardTitle>
                  <CardDescription>Formato con el que se encabezarán reportes, constancias y puntos de cuenta emitidos por GATH.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSeleccionarTipo("FIJO")}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSeleccionarTipo("FIJO")}
                      className={`flex cursor-pointer flex-col justify-between rounded-xl border-2 p-4 transition-all ${!esGenerico ? "border-primary bg-primary/5 shadow-xs" : "border-border/60 bg-card text-muted-foreground hover:border-border hover:bg-muted/20"}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Sparkles className={`size-4 ${!esGenerico ? "text-primary" : "text-muted-foreground"}`} />
                            <span className="text-sm font-semibold text-foreground">Institucional (Fijo)</span>
                          </div>
                          {!esGenerico && <CheckCircle2 className="size-4 text-primary" />}
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Incluye logotipos oficiales en el encabezado y la franja institucional en el pie. Permite cargar imágenes y restaurar versiones.
                        </p>
                      </div>
                      <div className="mt-4 flex items-center gap-2 border-t border-border/50 pt-3">
                        <Badge variant={!esGenerico ? "default" : "outline"} className="text-[10px]">Recomendado para producción</Badge>
                      </div>
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSeleccionarTipo("GENERICO")}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSeleccionarTipo("GENERICO")}
                      className={`flex cursor-pointer flex-col justify-between rounded-xl border-2 p-4 transition-all ${esGenerico ? "border-primary bg-primary/5 shadow-xs" : "border-border/60 bg-card text-muted-foreground hover:border-border hover:bg-muted/20"}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Building2 className={`size-4 ${esGenerico ? "text-primary" : "text-muted-foreground"}`} />
                            <span className="text-sm font-semibold text-foreground">Genérico (Neutral)</span>
                          </div>
                          {esGenerico && <CheckCircle2 className="size-4 text-primary" />}
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Diseño formal sobrio sin imágenes ni escudos. Ideal para auditorías internas, economía de impresión o contingencias (RN-009-01).
                        </p>
                      </div>
                      <div className="mt-4 flex items-center gap-2 border-t border-border/50 pt-3">
                        <Badge variant="outline" className="text-[10px]">Solo lectura</Badge>
                      </div>
                    </div>
                  </div>
                  {esGenerico && (
                    <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <p>En modalidad <strong>Genérica</strong> las imágenes del PDF se mantienen en solo lectura. Seleccione <strong>Institucional (Fijo)</strong> para personalizarlas.</p>
                    </div>
                  )}
                  <div className="mt-4 flex justify-end">
                    <Button type="button" onClick={form.handleSubmit(onGuardar)} disabled={isPending || !form.formState.isDirty} className="gap-2 text-xs">
                      {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                      Guardar modalidad
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border shadow-xs">
                <CardHeader className="pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Layers className="size-4.5 text-primary" aria-hidden /> Componentes visuales del cintillo
                      </CardTitle>
                      <CardDescription>Actualice cada elemento gráfico por separado. Se admite PNG, JPG o WebP de hasta 5 MB.</CardDescription>
                    </div>
                    <div className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                      <ShieldCheck className="size-4 text-primary" /> Historial de 5 versiones
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <CampoLogoUpload campo="logo_principal_clave" etiqueta="Logo principal (izquierdo)" descripcion="Escudo nacional o emblema institucional." urlActual={urlPrincipal} predeterminado={!config?.logoPrincipalClave} deshabilitado={esGenerico} onSubido={refrescarConfig} />
                    <CampoLogoUpload campo="logo_secundario_clave" etiqueta="Logo secundario (derecho)" descripcion="Logo conmemorativo o de organismo rector." urlActual={urlSecundario} predeterminado={!config?.logoSecundarioClave} deshabilitado={esGenerico} onSubido={refrescarConfig} />
                    <CampoLogoUpload campo="cintillo_pie_clave" etiqueta="Cintillo de pie de página" descripcion="Franja gráfica inferior del folio." urlActual={urlPie} predeterminado={!config?.cintilloPieClave} deshabilitado={esGenerico} onSubido={refrescarConfig} />
                  </div>
                </CardContent>
              </Card>
            </div>

            <aside className="lg:sticky lg:top-4">
              <Card className="overflow-hidden border-border shadow-xs">
                <CardHeader className="border-b bg-muted/30 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base"><FileCheck2 className="size-4.5 text-primary" aria-hidden /> Vista previa</CardTitle>
                    <Badge variant="outline" className="font-mono text-[10px]">{esGenerico ? "Genérico" : "Institucional"}</Badge>
                  </div>
                  <CardDescription>Encabezado y pie con las imágenes vigentes.</CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="overflow-hidden rounded-lg border border-border/80 bg-background shadow-sm">
                    <div className="flex min-h-[66px] items-center justify-between gap-2 border-b border-border/60 bg-card/60 p-3">
                      {esGenerico ? (
                        <div className="w-full space-y-1 py-1 text-center">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-foreground">Sistema de Gestión</p>
                          <p className="text-[9px] text-muted-foreground">DOCUMENTO OFICIAL</p>
                        </div>
                      ) : (
                        <>
                          <div className="flex h-10 w-16 items-center justify-start">
                            {urlPrincipal ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={urlVigente(urlPrincipal)} alt="Logo principal" className="max-h-full max-w-full object-contain" />
                            ) : <div className="flex h-7 w-14 items-center justify-center rounded border bg-muted/80 text-[9px] text-muted-foreground">Sin logo</div>}
                          </div>
                          <div className="min-w-0 px-1 text-center">
                            <p className="text-[10px] font-bold leading-tight text-foreground">Comisión Nacional de Telecomunicaciones</p>
                            <p className="text-[8px] text-muted-foreground">Gestión del Talento Humano</p>
                          </div>
                          <div className="flex h-10 w-16 items-center justify-end">
                            {urlSecundario ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={urlVigente(urlSecundario)} alt="Logo secundario" className="max-h-full max-w-full object-contain" />
                            ) : <div className="flex h-7 w-14 items-center justify-center rounded border bg-muted/80 text-[9px] text-muted-foreground">Sin logo</div>}
                          </div>
                        </>
                      )}
                    </div>
                    <div className="space-y-2 p-5">
                      <div className="h-2.5 w-1/3 rounded bg-muted/70" />
                      <div className="space-y-1.5 pt-1">
                        <div className="h-1.5 w-full rounded bg-muted/50" />
                        <div className="h-1.5 w-5/6 rounded bg-muted/50" />
                        <div className="h-1.5 w-4/6 rounded bg-muted/50" />
                      </div>
                    </div>
                    <div className="relative flex min-h-[44px] flex-col justify-end overflow-hidden border-t border-border/60 bg-card/60">
                      {!esGenerico && urlPie ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={urlVigente(urlPie)} alt="Cintillo de pie" className="h-7 w-full object-cover opacity-90" />
                      ) : !esGenerico ? (
                        <div className="h-3.5 w-full bg-linear-to-r from-primary/30 via-accent/30 to-primary/30" />
                      ) : null}
                      <div className="flex items-center justify-between bg-background/80 px-3 py-1 text-[9px] text-muted-foreground">
                        <span>Generado por GATH</span>
                        <span>Página 1 de 1</span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">Los cambios de imágenes del PDF se aplican al subirlos y se reflejan en los documentos generados.</p>
                </CardContent>
              </Card>
            </aside>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
