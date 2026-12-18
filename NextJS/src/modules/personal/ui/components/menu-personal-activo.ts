import {
  AlertCircle,
  ArrowRightFromLine,
  ArrowRightLeft,
  Badge,
  BadgePlus,
  BarChart3,
  Bell,
  BookCheck,
  BookKey,
  BookUser,
  Boxes,
  Briefcase,
  BriefcaseBusiness,
  BriefcaseConveyorBelt,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  ContactRound,
  DoorOpen,
  FileChartLine,
  FileSpreadsheet,
  FileStack,
  FileText,
  FolderOpenDot,
  Handshake,
  Home,
  IdCard,
  LayoutDashboard,
  List,
  ListCheck,
  MoveDownRight,
  NotebookTabs,
  SignpostBig,
  User,
  UserPlus,
  UserRoundSearch,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { RUTA_DOCUMENTOS } from "@/shared/lib/administracion-sistema";

export type SubMenuItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** Código de permiso requerido (sin él, visible para todos). */
  permiso?: string;
  /** Basta uno de estos códigos de permiso (para entradas que agrupan varias etapas). */
  permisos?: string[];
  /** Subtítulo o separador visual previo a este ítem. */
  subtituloPrevio?: string;
  /** Activo también en sus subrutas (detalle de un expediente, solicitud, etc.). */
  activoEnSubrutas?: boolean;
};

export type MenuItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** Código de permiso requerido (sin él, visible para todos). */
  permiso?: string;
  /** Basta uno de estos códigos de permiso. */
  permisos?: string[];
  subMenu?: SubMenuItem[];
};

/** Menú del módulo «Gestión de Personal Activo». Exportado para probar su orden y contenido. */
export const MENU_PERSONAL: MenuItem[] = [
  {
    title: "Inicio",
    url: "/dashboard",
    icon: Home,
  },
  {
    permiso: "notificaciones.ver_propias",
    title: "Notificaciones",
    url: "/personal/notificaciones",
    icon: Bell,
  },
  {
    
    title: "Personal Trabajador",
    url: "#",
    icon: User,
    subMenu: [
      {
        title: "Agregar Trabajador",
        url: "/personal/registrar",
        icon: UserPlus,
        permiso: "personal.crear",
      },
      {
        title: "Consultar/Actualizar",
        url: "/personal/consultar",
        icon: ListCheck,
        permiso: "personal.ver",
      },
      {
        title: "Agregar Familiar",
        url: "/familiares/registrar",
        icon: ContactRound,
        permiso: "familiares.crear",
      },
      {
        title: "Consultar Familiar",
        url: "/familiares/consultar",
        icon: BookUser,
        permiso: "familiares.ver",
      },
      {
        title: "Carga Masiva",
        url: "/personal/carga-masiva",
        icon: FileSpreadsheet,
        permiso: "personal.carga_masiva",
        subtituloPrevio: "Procesos masivos",
      },
    ],
  },
  {
    icon: Handshake,
    title: "Ingreso de personal",
    url: "#",
    subMenu: [
      {
        title: "Resumen de ingreso",
        url: "/ingreso",
        icon: LayoutDashboard,
        permisos: [
          "postulacion.ver_bandeja",
          "postulacion.ver_periodos",
          "postulacion.gestionar_periodos",
          "postulacion.ver_solicitudes",
          "postulacion.ver_ingresos",
        ],
      },
      {
        title: "Períodos de captación",
        url: "/captacion/periodos",
        icon: CalendarRange,
        permiso: "postulacion.ver_periodos",
        activoEnSubrutas: true,
      },
      {
        title: "Postulantes",
        url: "/captacion/expedientes",
        icon: UserRoundSearch,
        permiso: "postulacion.ver_bandeja",
        activoEnSubrutas: true,
      },
      {
        title: "Solicitudes de Presupuesto",
        url: "/presupuesto/solicitudes",
        icon: Wallet,
        permiso: "postulacion.ver_solicitudes",
        activoEnSubrutas: true,
      },
      {
        title: "Aprobación de ingresos",
        url: "/direccion/ingresos",
        icon: ClipboardCheck,
        permiso: "postulacion.ver_ingresos",
        activoEnSubrutas: true,
      },
    ],
  },
  {
    
    title: "Ub. Administrativas",
    url: "#",
    icon: SignpostBig,
    subMenu: [
      {
        title: "Crear Ub. Administrativa",
        url: "/organizacion/crear-ubicacion",
        icon: ArrowRightFromLine,
        permiso: "organizacion.crear",
      },
      {
        title: "Crear Direcciones",
        url: "/organizacion/crear-ubicacion-administrativa-direccion",
        icon: MoveDownRight,
        permiso: "organizacion.crear",
      },
      {
        title: "Consultar Ub. Admnistrativas",
        url: "/organizacion/listado-ubicacion-administrativa",
        icon: List,
        permiso: "organizacion.ver",
      },
      {
        title: "Actualizar Ub. Admnistrativas",
        url: "/organizacion/actualizar-ubicacion",
        icon: Boxes,
        permiso: "organizacion.editar",
      },
    ],
  },
  {
    
    title: "Gestión De Codigos",
    url: "#",
    icon: Badge,
    subMenu: [
      {
        title: "Crear Nuevo Código",
        url: "/cargos/crear-codigo",
        icon: BadgePlus,
        permiso: "cargos.crear",
      },
      {
        title: "Consultar/Actualizar",
        url: "/cargos",
        icon: List,
        permiso: "cargos.ver",
      },
    ],
  },
  {
    
    title: "Movimientos",
    url: "#",
    icon: ArrowRightLeft,
    subMenu: [
      {
        title: "Asignar Cargo",
        url: "/movimientos/asignar-codigo",
        icon: BriefcaseBusiness,
        permiso: "cargos.asignar",
      },
      {
        title: "Asignar Cargo Esp",
        url: "/movimientos/asignar-codigo-especial",
        icon: Briefcase,
        permiso: "cargos.asignar",
      },
      {
        title: "Asignar Encargaduría",
        url: "/movimientos/prestamo-cargo",
        icon: ArrowRightLeft,
        permiso: "cargos.prestar",
      },
      {
        title: "Cambiar Cargo",
        url: "/movimientos/cambiar-codigo",
        icon: BriefcaseConveyorBelt,
        permiso: "movimientos.registrar_traslado",
      },
      {
        title: "Cambiar Estatus",
        url: "/movimientos/cambiar-estatus",
        icon: FileChartLine,
        permiso: "cargos.editar",
      },
      {
        title: "Egresar/Pasivo",
        url: "/movimientos/cambiar-pasivo",
        icon: BookCheck,
        permiso: "pasivos.cambiar_condicion",
      },
      {
        title: "Consultar Movimientos",
        url: "/movimientos",
        icon: ListCheck,
        permiso: "movimientos.ver",
      },
      {
        title: "Puntos de Cuenta",
        url: "/movimientos/puntos-cuenta",
        icon: FileText,
        permiso: "puntocuenta.ver",
      },
    ],
  },
  {
    
    icon: BarChart3,
    title: "Reportes",
    url: "#",
    subMenu: [
      {
        title: "Panel gráfico",
        url: "/reportes/graficos",
        icon: BarChart3,
        permiso: "reportes.estadisticas",
        activoEnSubrutas: true,
      },
      {
        title: "Consultar Trabajador",
        url: "/reportes/empleados",
        icon: IdCard,
        permiso: "reportes.ver",
      },
      {
        title: "Consultar Familiares",
        url: "/reportes/familiares",
        icon: NotebookTabs,
        permiso: "reportes.ver",
      },
      {
        title: "Consultar Egresados",
        url: "/reportes/egresados",
        icon: DoorOpen,
        permiso: "reportes.ver",
      },
      {
        title: "Consultar Cargos",
        url: "/reportes/codigos",
        icon: BookKey,
        permiso: "reportes.ver",
      },
    ],
  },
  {
    permiso: "configuracion.editar",
    icon: FolderOpenDot,
    title: "Retroalimentación",
    url: "/retroalimentacion",
  },
  {
    icon: FileStack,
    title: "Documentos",
    url: "#",
    subMenu: [
      {
        title: "Plantillas",
        url: RUTA_DOCUMENTOS,
        icon: FileStack,
        permiso: "documentos.ver_plantillas",
        activoEnSubrutas: true,
      },
    ],
  },
  {
    permiso: "bienestar.ver_solicitudes",
    icon: ListCheck,
    title: "Actualización de Datos",
    url: "#",
    subMenu: [
      {
        title: "Solicitudes de actualización",
        url: "/personal/bienestar/solicitudes",
        icon: ListCheck,
        permiso: "bienestar.ver_solicitudes",
      },
      {
        title: "Procesos de actualización",
        url: "/personal/bienestar/procesos",
        icon: CalendarClock,
        permiso: "bienestar.gestionar_procesos_actualizacion",
      },
      {
        title: "Reportes de Error Laboral",
        url: "/personal/reportes-error",
        icon: AlertCircle,
        permiso: "personal.reportes_error_ver",
      },
    ],
  },
  {
    permiso: "bienestar.ver_jubilaciones",
    icon: CalendarClock,
    title: "Jubilaciones",
    url: "/personal/bienestar/jubilaciones",
  },
  {
    permiso: "autogestion.censo_ver_todos",
    icon: FileSpreadsheet,
    title: "Censo de Vivienda",
    url: "#",
    subMenu: [
      {
        title: "Respuestas de encuesta",
        url: "/personal/censo/respuestas",
        icon: FileSpreadsheet,
        permiso: "autogestion.censo_ver_todos",
      },
      {
        title: "Métricas",
        url: "/personal/censo/metricas",
        icon: BarChart3,
        permiso: "autogestion.censo_ver_todos",
      },
    ],
  },
];

