"use client";

/**
 * Dashboard principal de GATH (restaurado de `(protected)/dashboard/page.tsx`
 * tras el error de G7). Es el selector de módulos del sistema, con tarjetas e
 * imágenes por módulo.
 *
 * Solo se muestran los módulos de primer nivel: Administración del sistema,
 * Gestión de Trabajadores (incluye el ingreso de personal: Captación,
 * Presupuesto, Dirección General y plantillas), Carnetización y Autogestión. El personal pasivo se
 * gestiona dentro de Gestión de Trabajadores con el selector
 * «Gestión Personal Activo/Pasivo» de la cabecera (no es una tarjeta aparte).
 * Cargos, Familiares, Organización, Movimientos, Reportes y Catálogos viven
 * dentro del módulo Gestión de Trabajadores y no son tarjetas del dashboard.
 *
 * Los módulos se muestran por PERMISO (`tienePermiso`, R16), no por rol ni
 * departamento. Conserva el diálogo obligatorio de cambio de contraseña.
 */
import { SignOut } from "@/components/signout-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Check } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { RUTA_RESUMEN_INGRESO } from "@/shared/lib/administracion-sistema";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { PERMISOS_INGRESO_POSTULACION } from "@/shared/lib/permisos-postulacion";
import Loading from "@/shared/ui/components/loading";
import { useEffect, useState } from "react";

import CambiarPasswordDialog from "@/modules/auth/ui/cambiar-password-dialog";
import { useIdentidad } from "@/shared/ui/components/identidad-provider";
import { urlVersionada } from "@/modules/configuracion/infrastructure/http/identidad-publica";

type Modulo = {
  id: string;
  name: string;
  imageSrc: string;
  href: string;
  alt: string;
  /** Permiso requerido para ver el módulo (R16: por código, no por rol). */
  permiso: string;
  /** Otros permisos que también bastan para ver la tarjeta. */
  permisosAlternos?: string[];
  /** Descripción breve bajo el título. */
  descripcion: string;
};

/** Permisos del flujo de ingreso: también abren «Gestión de Trabajadores» (grupo «Ingreso de personal»). */
const PERMISOS_INGRESO = [...PERMISOS_INGRESO_POSTULACION, "documentos.ver_plantillas"];

/** Primera pantalla de ingreso que la sesión puede abrir (para quien no tiene `personal.ver`). */
const RUTAS_INGRESO: [string, string][] = [
  ...PERMISOS_INGRESO_POSTULACION.map((permiso): [string, string] => [
    permiso,
    RUTA_RESUMEN_INGRESO,
  ]),
  ["documentos.ver_plantillas", "/documentos/plantillas"],
];

function rutaDelModulo(modulo: Modulo, permisos: string[] | undefined): string {
  if (modulo.permisosAlternos && !tienePermiso(permisos, modulo.permiso)) {
    const alterna = RUTAS_INGRESO.find(([permiso]) => tienePermiso(permisos, permiso));
    if (alterna) return alterna[1];
  }
  return modulo.href;
}

function moduloVisible(modulo: Modulo, permisos: string[] | undefined): boolean {
  return [modulo.permiso, ...(modulo.permisosAlternos ?? [])].some((p) =>
    tienePermiso(permisos, p),
  );
}

const MODULOS: Modulo[] = [
  {
    id: "Administracion",
    name: "Administración del sistema",
    imageSrc: "/images/departments/seguridad.jpg",
    href: "/usuarios",
    alt: "Administración del sistema",
    permiso: "identidad.ver_usuarios",
    descripcion: "Usuarios, roles, permisos y configuración del sistema.",
  },
  {
    id: "RAC",
    name: "Gestión de Trabajadores",
    imageSrc: "/images/departments/datos.jpg",
    href: "/personal",
    alt: "Gestión de trabajadores",
    permiso: "personal.ver",
    permisosAlternos: PERMISOS_INGRESO,
    descripcion: "Trabajadores, cargos, movimientos, reportes e ingreso de personal.",
  },
  {
    id: "Carnetizacion",
    name: "Carnetización",
    imageSrc: "/images/departments/carnetizacion.png",
    href: "/carnetizacion",
    alt: "Sistema de carnetización",
    permiso: "carnetizacion.ver",
    descripcion: "Emisión, plantillas y gestión de los carnets del personal.",
  },
  {
    id: "AUTOGESTION",
    name: "Autogestión",
    imageSrc: "/images/departments/autogestion.svg",
    href: "/autogestion",
    alt: "Autogestión de personal",
    permiso: "autogestion.ver_propio",
    descripcion: "Tus datos, solicitudes de actualización, carnet y constancias.",
  },
];

export default function Dashboard() {
  const { data: session, status, update: updateSession } = useSession();
  const router = useRouter();
  const { textos, imagenes, version } = useIdentidad();
  const modulosConfigurados: Modulo[] = MODULOS.map((modulo) => {
    if (modulo.id === "Administracion") return {
      ...modulo,
      name: textos.moduloAdminNombre,
      descripcion: textos.moduloAdminDescripcion,
      alt: textos.moduloAdminAlt,
      imageSrc: urlVersionada(imagenes.moduloAdmin, version),
    };
    if (modulo.id === "RAC") return {
      ...modulo,
      name: textos.moduloTrabajadoresNombre,
      descripcion: textos.moduloTrabajadoresDescripcion,
      alt: textos.moduloTrabajadoresAlt,
      imageSrc: urlVersionada(imagenes.moduloTrabajadores, version),
    };
    if (modulo.id === "Carnetizacion") return {
      ...modulo,
      name: textos.moduloCarnetizacionNombre,
      descripcion: textos.moduloCarnetizacionDescripcion,
      alt: textos.moduloCarnetizacionAlt,
      imageSrc: urlVersionada(imagenes.moduloCarnetizacion, version),
    };
    if (modulo.id === "AUTOGESTION") return {
      ...modulo,
      name: textos.moduloAutogestionNombre,
      descripcion: textos.moduloAutogestionDescripcion,
      alt: textos.moduloAutogestionAlt,
      imageSrc: urlVersionada(imagenes.moduloAutogestion, version),
    };
    return modulo;
  });
  const [showChangePassword, setShowChangePassword] = useState(false);

  useEffect(() => {
    if (session?.user?.debeCambiarPassword) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- abre el diálogo cuando la sesión (asíncrona) lo exige
      setShowChangePassword(true);
    }
  }, [session?.user?.debeCambiarPassword]);

  if (status === "loading") {
    return <Loading promiseMessage="Cargando Sesión" />;
  }

  return (
    <>
      <div className="mb-10 mt-4 flex flex-col items-center px-4 text-center">
        <h1 className="mb-2 text-center text-2xl sm:text-3xl font-bold text-white">
          {textos.tituloDashboard}
        </h1>
        <p className="text-center text-lg sm:text-xl text-white">
          {textos.subtituloDashboard}
        </p>
        <SignOut />
      </div>
      <div
        id="dashboard-modulos"
        data-testid="dashboard-modulos"
        className="mx-4 sm:mx-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4"
      >
        {modulosConfigurados.filter((modulo) => moduloVisible(modulo, session?.user?.permisos)).map(
          (modulo) => (
            <Card
              key={modulo.id}
              onClick={() => router.push(rutaDelModulo(modulo, session?.user?.permisos))}
              className="block cursor-pointer p-0 transition-all duration-200 hover:scale-105"
            >
              <div
                dir="rtl"
                className="relative end-0 top-4 z-10 w-fit rounded-full bg-green-700 p-1 text-white"
              >
                <Check size={18} aria-hidden="true" />
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen configurable desde la interfaz */}
              <img
                src={modulo.imageSrc}
                alt={modulo.alt}
                className="relative h-60 w-full overflow-hidden object-contain"
                loading="lazy"
                decoding="async"
              />
              <Card className="rounded bg-muted/25 text-center">
                <CardHeader>
                  <CardTitle className="text-xl">{modulo.name}</CardTitle>
                </CardHeader>
                <CardContent className="h-full text-center">
                  <p className="text-sm text-muted-foreground">{modulo.descripcion}</p>
                </CardContent>
              </Card>
            </Card>
          ),
        )}
      </div>

      <CambiarPasswordDialog
        open={showChangePassword}
        onCambiada={() => {
          updateSession({ debeCambiarPassword: false });
          setShowChangePassword(false);
        }}
      />
    </>
  );
}
