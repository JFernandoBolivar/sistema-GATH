"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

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
import { SelectorGestionPersonal } from "@/components/layout/selector-gestion-personal";
import { Skeleton } from "@/components/ui/skeleton";
import { filtrarMenuPorPermisos } from "@/shared/lib/permiso-menu";
import {
  ContadorMenuNotificaciones,
  moduloDeRutaNotificaciones,
} from "@/modules/notificaciones/ui/contador-menu-notificaciones";
import { MENU_PERSONAL } from "./menu-personal-activo";

export function AppSidebarPersonal() {
  const pathname = usePathname();
  const activeSubmenuByPath = useMemo(() => {
    if (pathname?.startsWith("/movimientos")) return "Movimientos";
    if (pathname?.startsWith("/cargos")) return "Gestión De Codigos";
    if (pathname?.startsWith("/organizacion")) return "Ub. Administrativas";
    if (pathname?.startsWith("/reportes")) return "Reportes";
    if (
      pathname?.startsWith("/captacion") ||
      pathname?.startsWith("/presupuesto") ||
      pathname?.startsWith("/direccion") ||
      pathname?.startsWith("/ingreso") ||
      pathname?.startsWith("/personal/ingreso")
    )
      return "Ingreso de personal";
    if (
      pathname?.startsWith("/personal/documentos") ||
      pathname?.startsWith("/documentos/plantillas")
    ) {
      return "Documentos";
    }
    if (pathname?.startsWith("/personal/bienestar")) return "Actualización de Datos";
    if (pathname?.startsWith("/personal/censo")) return "Censo de Vivienda";
    return "Personal Trabajador";
  }, [pathname]);

  const [toggledSubmenu, setToggledSubmenu] = useState<{
    path: string;
    menu: string | null;
  } | null>(null);

  const openSubmenu =
    toggledSubmenu && toggledSubmenu.path === pathname ? toggledSubmenu.menu : activeSubmenuByPath;

  const toggleSubmenu = (title: string) => {
    setToggledSubmenu({
      path: pathname ?? "",
      menu: openSubmenu === title ? null : title,
    });
  };
  const { data: session } = useSession();

  const filteredItems = filtrarMenuPorPermisos(MENU_PERSONAL, session?.user?.permisos);

  return (
    <Sidebar>
      <SidebarContent className="flex flex-col justify-between">
        <SidebarGroup>
          <SidebarGroupLabel className="w-full h-fit">
            <Image
              src="/logoOAC.png"
              alt="Logo CONATEL"
              width={150}
              height={98}
              className="h-full w-full object-cover rounded-2xl"
            />
          </SidebarGroupLabel>
          <SelectorGestionPersonal className="mt-3 px-2 lg:hidden" tono="claro" />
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
                  <SidebarMenuItem key={item.title} className="mt-5">
                    {item.subMenu ? (
                      <>
                        <SidebarMenuButton
                          onClick={() => toggleSubmenu(item.title)}
                          className="text-sm h-fit cursor-pointer"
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
                              <div key={subItem.title}>
                                {subItem.subtituloPrevio ? (
                                  <div className="mt-3 mb-1 pt-2 border-t border-sidebar-border/60">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80 block">
                                      {subItem.subtituloPrevio}
                                    </span>
                                  </div>
                                ) : null}
                                <SidebarMenuButton
                                  asChild
                                  isActive={
                                    pathname === subItem.url ||
                                    (subItem.activoEnSubrutas &&
                                      !!pathname?.startsWith(`${subItem.url}/`)) ||
                                    (subItem.url ===
                                      "/organizacion/listado-ubicacion-administrativa" &&
                                      pathname === "/organizacion")
                                  }
                                  className="mt-2 text-sm"
                                >
                                  <Link href={subItem.url} className="text-sm">
                                    <subItem.icon className="h-[32px]" />
                                    {subItem.title}
                                  </Link>
                                </SidebarMenuButton>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <SidebarMenuButton asChild isActive={pathname === item.url}>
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
            </div>
          ) : (
            <div className="p-2 rounded-2xl border border-sidebar-border/60">
              <div className="flex flex-col">
                <p className="font-semibold">{session.user.name}</p>
                <p className="text-sm text-muted-foreground font-bold">
                  C.I: {session.user.cedula}
                </p>
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">
                  Rol: {session.user.role.nombre_visible || session.user.role.nombre_rol}
                </p>
              </div>
            </div>
          )}
        </SidebarFooter>
      </SidebarContent>
    </Sidebar>
  );
}
