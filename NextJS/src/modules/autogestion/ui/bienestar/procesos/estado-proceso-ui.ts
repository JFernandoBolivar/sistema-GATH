import { Ban, CircleCheck, DoorClosed, DoorOpen, type LucideIcon } from "lucide-react";
import type { TonoEstado } from "@/shared/ui/components/status-badge";
import type { EstadoProceso } from "../../../application/dtos/proceso-dto";

export const PRESENTACION_PROCESO: Record<
  EstadoProceso,
  { texto: string; tono: TonoEstado; icono: LucideIcon; ayuda: string }
> = {
  BORRADOR: {
    texto: "Borrador",
    tono: "neutral",
    icono: CircleCheck,
    ayuda: "Aún no se notificó a los trabajadores. Puede editar todo antes de abrirlo.",
  },
  ABIERTO: {
    texto: "Abierto",
    tono: "success",
    icono: DoorOpen,
    ayuda: "Los trabajadores del alcance ya tienen la ventana habilitada.",
  },
  CERRADO: {
    texto: "Cerrado",
    tono: "danger",
    icono: DoorClosed,
    ayuda: "No admite más envíos; las solicitudes no enviadas quedaron vencidas.",
  },
  ANULADO: {
    texto: "Anulado",
    tono: "danger",
    icono: Ban,
    ayuda: "Cierre anticipado con motivo. Se conserva el historial y no admite cambios.",
  },
};

export const OPCIONES_ESTADO_PROCESO = [
  { valor: "", texto: "Todos los estados" },
  { valor: "BORRADOR", texto: "Borrador" },
  { valor: "ABIERTO", texto: "Abierto" },
  { valor: "CERRADO", texto: "Cerrado" },
  { valor: "ANULADO", texto: "Anulado" },
];
