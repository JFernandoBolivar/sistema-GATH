"use client";
import {
  Bell,
  BookCheck,
  ChevronDown,
  ClipboardList,
  ChevronRight,
  Home,
  List,
  LucideIcon,
  Mail,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { filtrarMenuPorPermisos } from "@/shared/lib/permiso-menu";
import {
  ContadorMenuNotificaciones,
  moduloDeRutaNotificaciones,
} from "@/modules/notificaciones/ui/contador-menu-notificaciones";
import {
  RUTA_AUDITORIA,
  RUTA_AUTOGESTION_CONFIG,
  RUTA_CORREO_ACCESO,
  RUTA_PARAMETROS,
  RUTA_PROCESO_INGRESO,
  RUTA_REGLAS_CATALOGOS,
  RUTA_USUARIOS,
  RUTA_VISUAL,
  SECCION_CONFIGURACION,
  SECCION_USUARIOS,
} from "@/shared/lib/administracion-sistema";

type MenuItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** Código de permiso requerido (sin él, visible para todos). */
  permiso?: string;
  subMenu?: SubMenuItem[];
};

type SubMenuItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** Código de permiso requerido (sin él, visible para todos). */
  permiso?: string;
};

const items: MenuItem[] = [
  {
    title: "Inicio",
    url: "/dashboard",
    icon: Home,
  },
  {
    permiso: "notificaciones.ver_propias",
    title: "Notificaciones",
    url: "/usuarios/notificaciones",
    icon: Bell,
  },
  {
    title: SECCION_USUARIOS,
    url: "#",
    icon: User,
    subMenu: [
      {
        title: "Usuarios",
        url: RUTA_USUARIOS,
        icon: List,
        permiso: "identidad.ver_usuarios",
      },
      {
        title: "Roles y permisos",
        url: "/usuarios/roles",
        icon: ShieldCheck,
        permiso: "identidad.ver_roles",
      },
    ],
  },
  {
    title: SECCION_CONFIGURACION,
    url: "#",
    icon: Settings,
    subMenu: [
      {
        title: "Parámetros del sistema",
        url: RUTA_PARAMETROS,
        icon: Settings,
        permiso: "configuracion.editar",
      },
      {
        title: "Identidad visual",
        url: RUTA_VISUAL,
        icon: BookCheck,
        permiso: "configuracion.editar",
      },
      {
        title: "Correo de acceso",
        url: RUTA_CORREO_ACCESO,
        icon: Mail,
        permiso: "configuracion.editar",
      },
      {
        title: "Solicitudes de autogestión",
        url: RUTA_AUTOGESTION_CONFIG,
        icon: ClipboardList,
        permiso: "configuracion.editar",
      },
      {
        title: "Reglas de catálogos y motivos de movimiento",
        url: RUTA_REGLAS_CATALOGOS,
        icon: SlidersHorizontal,
        permiso: "configuracion.editar",
      },
      {
        title: "Proceso de ingreso",
        url: RUTA_PROCESO_INGRESO,
        icon: ClipboardList,
        permiso: "configuracion.editar",
      },
    ],
  },
  {
    title: "Bitácora de auditoría",
    url: RUTA_AUDITORIA,
    icon: ShieldCheck,
    permiso: "auditoria.ver_logs",
  },
];

export function AppSidebarSecurity() {
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const toggleSubmenu = (title: string) => {
    setOpenSubmenu(openSubmenu === title ? null : title);
  };
  const { data: session } = useSession();

  const filteredItems = filtrarMenuPorPermisos(items, session?.user?.permisos);

  return (
    <Sidebar>
      <SidebarContent className="flex flex-col justify-between">
        <SidebarGroup>
          <SidebarGroupLabel className="w-full h-fit">
            <Image
              src="/logoOAC.png"
              alt="Logo 1"
              width={150}
              height={98}
              className="h-full w-full object-cover rounded-2xl"
            />
          </SidebarGroupLabel>
          <SidebarGroupContent>
            {!session ? (
              <>
                {Array.from({ length: 5 }).map((_, index) => (
                  <SidebarMenuItem key={index}>
                    <Skeleton className="w-full p-2 bg-gray-200 animate-pulse mt-3" />
                  </SidebarMenuItem>
                ))}
              </>
            ) : (
              <SidebarMenu>
                {filteredItems.map((item) => (
                  <SidebarMenuItem key={item.title} className={"mt-5"}>
                    {item.subMenu ? (
                      <>
                        <SidebarMenuButton
                          onClick={() => toggleSubmenu(item.title)}
                          className="text-sm h-fit"
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className="flex items-center">
                              <item.icon className="h-[16px]" />
                              <span className="ml-2 text-sm">{item.title}</span>
                            </div>
                            {openSubmenu === item.title ? (
                              <ChevronDown size={20} />
                            ) : (
                              <ChevronRight size={20} />
                            )}
                          </div>
                        </SidebarMenuButton>
                        {openSubmenu === item.title && (
                          <div className="pl-8 py-1 gap-1 text-sm">
                            {item.subMenu.map((subItem) => (
                              <SidebarMenuButton
                                key={subItem.title}
                                asChild
                                className="mt-2 text-sm"
                              >
                                <Link href={subItem.url} className="text-sm">
                                  <subItem.icon className="h-[32px]" />
                                  {subItem.title}
                                </Link>
                              </SidebarMenuButton>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <SidebarMenuButton asChild>
                          <Link href={item.url} className="flex items-center text-sm">
                            <item.icon className="h-[32px]" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                        {(() => {
                          const modulo = moduloDeRutaNotificaciones(item.url);
                          return modulo ? <ContadorMenuNotificaciones modulo={modulo} /> : null;
                        })()}
                      </>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarFooter>
          {!session ? (
            <div className="p-2 rounded-2xl border border-sidebar-border/60 flex flex-col gap-2">
              <div className="flex flex-col gap-2">
                <Skeleton className="w-full p-2 bg-gray-200 animate-pulse" />
                <Skeleton className="w-full p-2 bg-gray-200 animate-pulse" />
              </div>
              <div className="flex flex-col gap-2">
                <Skeleton className="w-full p-2 bg-gray-200 animate-pulse" />
                <Skeleton className="w-full p-2 bg-gray-200 animate-pulse" />
              </div>
            </div>
          ) : (
            <div className="p-2 rounded-2xl border border-sidebar-border/60 ">
              <div className="flex flex-col">
                <p className="font-semibold">{session.user.name}</p>
                <p className="text-sm text-muted-foreground font-bold">
                  C.I: {session.user.cedula}
                </p>
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">
                  Rol:{" "}
                  {session.user.role?.nombre_visible || session.user.role?.nombre_rol || "Sin Rol"}
                </p>
              </div>
            </div>
          )}
        </SidebarFooter>
      </SidebarContent>
    </Sidebar>
  );
}
