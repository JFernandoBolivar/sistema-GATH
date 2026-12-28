"use client";

import type { ModuloNotificaciones } from "@/modules/notificaciones/domain/entities/notificacion";
import { CampanaNotificaciones } from "@/modules/notificaciones/ui/campana-notificaciones";
import { SignOut } from "@/components/signout-button";
import { BotonCambiarPassword } from "@/modules/auth/ui/boton-cambiar-password";
import { BotonInstalarApp } from "@/shared/ui/components";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SelectorGestionPersonal } from "@/components/layout/selector-gestion-personal";
import { NOMBRE_ADMINISTRACION, SECCION_POR_RUTA } from "@/shared/lib/administracion-sistema";
import { useIdentidad } from "@/shared/ui/components/identidad-provider";

/**
 * Cabecera fija del shell. El nombre del área se muestra como contexto (nunca
 * como `<h1>`: el título de la pantalla es el único `<h1>` de la vista).
 */
const AREAS_INGRESO: Record<string, { titulo: string; subtitulo: string }> = {
  captacion: {
    titulo: "Captación",
    subtitulo: "Ingreso de personal · Gestión Administrativa de Talento Humano",
  },
  presupuesto: {
    titulo: "Presupuesto",
    subtitulo: "Ingreso de personal · Gestión Administrativa de Talento Humano",
  },
  direccion: {
    titulo: "Dirección General",
    subtitulo: "Ingreso de personal · Gestión Administrativa de Talento Humano",
  },
  ingreso: { titulo: "Ingreso de personal", subtitulo: "Gestión Administrativa de Talento Humano" },
};

export function HeaderLayout({
  children,
  title,
  subtitle,
  moduloNotificaciones,
  rutaNotificaciones,
  acciones,
}: Readonly<{
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  /** Bandeja que muestra la campana de esta cabecera. */
  moduloNotificaciones: ModuloNotificaciones;
  /** Página de notificaciones del módulo actual («Ver todas»). */
  rutaNotificaciones: string;
  /** Acciones propias del módulo (por ejemplo, el botón único de guía). */
  acciones?: React.ReactNode;
}>) {
  const { textos } = useIdentidad();
  const pathName = usePathname().split("/");
  const seccionAdministracion = SECCION_POR_RUTA[pathName[1] ?? ""];
  const areaIngreso =
    pathName[1] === "personal" && pathName[2] === "ingreso"
      ? AREAS_INGRESO.ingreso
      : AREAS_INGRESO[pathName[1] ?? ""];
  const tituloEfectivo = areaIngreso?.titulo ?? textos.tituloCabecera ?? title;
  const subtituloEfectivo = areaIngreso?.subtitulo ?? textos.subtituloCabecera ?? subtitle;

  return (
    <header className="sticky top-0 z-50 flex w-full items-center justify-between gap-2 border-b border-border bg-blue-900 px-2 py-2 shadow-sm sm:px-6 sm:py-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 text-white sm:flex-1">
        <div className="shrink-0 self-center">{children}</div>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate text-sm font-semibold leading-tight text-white sm:whitespace-normal sm:text-xl">
            {tituloEfectivo}
          </p>
          {subtituloEfectivo && (
            <p className="hidden break-words text-sm text-white/90 sm:block">{subtituloEfectivo}</p>
          )}
          {seccionAdministracion && (
            <Breadcrumb className="mt-1.5 hidden text-white sm:block">
              <BreadcrumbList className="text-white text-sm">
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href="/dashboard">{NOMBRE_ADMINISTRACION}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="text-white">{seccionAdministracion}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          )}
          <SelectorGestionPersonal className="mt-1.5 hidden lg:block" />
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-0.5 sm:gap-2">
        {acciones}
        <BotonInstalarApp variante="oscura" />
        <CampanaNotificaciones
          variante="oscura"
          modulo={moduloNotificaciones}
          rutaBandeja={rutaNotificaciones}
        />
        <BotonCambiarPassword variante="oscura" />
        <SignOut />
      </div>
    </header>
  );
}
