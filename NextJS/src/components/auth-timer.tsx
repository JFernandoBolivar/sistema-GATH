"use client";
import { useEffect, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import {
  cerrarSesionAction,
  extenderSesionAction,
} from "@/modules/auth/infrastructure/actions/auth-actions";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  RUTA_ACCESO_POSTULANTE,
  ROL_POSTULANTE,
  rutaTrasSesionTerminada,
} from "@/modules/postulacion/domain/acceso-ruta";

export const IDLE_TIMEOUT = 15 * 60 * 1000;
export const GRACE_PERIOD = 60 * 1000;
export const CANAL_ACTIVIDAD = "gath-auth-activity";
export const CLAVE_ACTIVIDAD_LOCAL = "gath-auth-ultima-actividad";
export const CLAVE_CIERRE_LOCAL = "gath-auth-cierre";

const ACTIVITY_EVENTS = [
  "mousedown",
  "pointerdown",
  "mousemove",
  "keydown",
  "keypress",
  "scroll",
  "wheel",
  "touchstart",
  "touchmove",
];
const ACTIVITY_THROTTLE_MS = 1000;

export function AuthController() {
  // Hook incondicional (rules-of-hooks). Sin SessionProvider, next-auth lanza y
  // el error boundary de la app lo captura; no se traga el error aquí.
  const { data: session } = useSession();
  const sessionUserId = session?.user?.id ?? null;
  const rolSesion = session?.user?.role?.nombre_rol;

  const [showAlert, setShowAlert] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(GRACE_PERIOD / 1000);
  const [extendiendo, setExtendiendo] = useState(false);
  const [errorExtension, setErrorExtension] = useState<string | null>(null);

  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const graceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);
  const modalOpenRef = useRef(false);

  const clearAllTimers = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (graceTimerRef.current) clearTimeout(graceTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
  };

  // Las funciones que necesita el efecto de montaje viven en refs para que
  // el listener de actividad se registre UNA sola vez por sesión activa,
  // sin depender de que `session` cambie identidad entre renders (evita
  // reiniciar timers a mitad de cuenta regresiva).
  const handleLogoutRef = useRef<(porInactividad?: boolean) => Promise<void>>(async () => {});
  const startIdleTimerRef = useRef<() => void>(() => {});
  const handleActivityRef = useRef<() => void>(() => {});
  const recibirActividadRemotaRef = useRef<() => void>(() => {});
  const difundirActividadRef = useRef<() => void>(() => {});
  const difundirCierreRef = useRef<() => void>(() => {});
  const cerrarRemotaRef = useRef<() => void>(() => {});
  const canalActividadRef = useRef<BroadcastChannel | null>(null);
  const ultimaActividadRef = useRef(0);

  // Las refs se actualizan en un efecto (no durante el render) en cada commit,
  // antes del efecto de montaje que las consume.
  useEffect(() => {
    handleLogoutRef.current = async (porInactividad = false) => {
      // El destino se decide con el rol de la sesión ANTES de cerrarla: un postulante vuelve a su acceso
      // (con «Tu sesión terminó» si fue por inactividad) y un empleado, al login del personal.
      const destino =
        rolSesion === ROL_POSTULANTE && !porInactividad
          ? RUTA_ACCESO_POSTULANTE
          : rutaTrasSesionTerminada(rolSesion);
      clearAllTimers();
      modalOpenRef.current = false;
      setShowAlert(false);
      difundirCierreRef.current();
      try {
        await cerrarSesionAction();
      } finally {
        window.location.href = destino;
      }
    };

    startIdleTimerRef.current = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        modalOpenRef.current = true;
        setErrorExtension(null);
        setExtendiendo(false);
        setShowAlert(true);
        setSecondsLeft(GRACE_PERIOD / 1000);
        if (countdownRef.current) clearInterval(countdownRef.current);
        countdownRef.current = setInterval(() => {
          setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
        }, 1000);
        if (graceTimerRef.current) clearTimeout(graceTimerRef.current);
        graceTimerRef.current = setTimeout(() => {
          handleLogoutRef.current(true);
        }, GRACE_PERIOD);
        // El aviso aparece GRACE_PERIOD antes de cumplirse IDLE_TIMEOUT, para
        // que el cierre de sesión real ocurra exactamente a los 15 minutos
        // de inactividad continuada (no 15 min + 1 min).
      }, IDLE_TIMEOUT - GRACE_PERIOD);
    };

    difundirActividadRef.current = () => {
      const mensaje = { tipo: "actividad", momento: Date.now() };
      try {
        canalActividadRef.current?.postMessage(mensaje);
      } catch {
        // El canal entre pestañas es una mejora; nunca debe romper la sesión.
      }
      try {
        window.localStorage.setItem(
          CLAVE_ACTIVIDAD_LOCAL,
          `${Date.now()}:${Math.random().toString(36).slice(2)}`,
        );
      } catch {
        // Almacenamiento bloqueado o modo privado: se mantiene el respaldo por BroadcastChannel.
      }
    };

    difundirCierreRef.current = () => {
      try {
        canalActividadRef.current?.postMessage({ tipo: "logout", momento: Date.now() });
      } catch {
        // Sin canal entre pestañas el cierre local sigue su curso.
      }
      try {
        window.localStorage.setItem(
          CLAVE_CIERRE_LOCAL,
          `${Date.now()}:${Math.random().toString(36).slice(2)}`,
        );
      } catch {
        // Sin almacenamiento disponible se omite la notificación remota.
      }
    };

    cerrarRemotaRef.current = () => {
      clearAllTimers();
      modalOpenRef.current = false;
      setShowAlert(false);
      window.location.href = rutaTrasSesionTerminada(rolSesion);
    };

    recibirActividadRemotaRef.current = () => {
      if (modalOpenRef.current) {
        clearAllTimers();
        modalOpenRef.current = false;
        setShowAlert(false);
        setErrorExtension(null);
        setExtendiendo(false);
      }
      startIdleTimerRef.current();
    };

    handleActivityRef.current = () => {
      // Mientras el modal está abierto, la sesión solo se extiende con una
      // decisión explícita del usuario (botones), no con actividad pasiva.
      if (modalOpenRef.current) return;
      const ahora = Date.now();
      if (ahora - ultimaActividadRef.current < ACTIVITY_THROTTLE_MS) return;
      ultimaActividadRef.current = ahora;
      // La actividad en cualquier pestaña mantiene viva la sesión en todas:
      // las cookies son compartidas y un temporizador aislado cerraría la sesión
      // global mientras el usuario trabaja en otra pestaña.
      difundirActividadRef.current();
      startIdleTimerRef.current();
    };
  });

  const handleLogout = () => handleLogoutRef.current();

  const handleStaySignedIn = async () => {
    if (extendiendo) return;
    setExtendiendo(true);
    setErrorExtension(null);
    try {
      const resultado = await extenderSesionAction();
      if (!resultado.success) {
        if (resultado.reintentable) {
          setErrorExtension(resultado.message);
          return;
        }
        // El backend rechazó el refresh: la sesión ya no se puede recuperar.
        await handleLogoutRef.current(true);
        return;
      }
      clearAllTimers();
      modalOpenRef.current = false;
      setShowAlert(false);
      difundirActividadRef.current();
      startIdleTimerRef.current();
    } catch (error) {
      setErrorExtension(
        error instanceof Error && error.message
          ? error.message
          : "No se pudo extender la sesión. Intente de nuevo.",
      );
    } finally {
      setExtendiendo(false);
    }
  };

  useEffect(() => {
    if (!sessionUserId) return;
    ultimaActividadRef.current = 0;
    const onActivity = () => handleActivityRef.current();
    ACTIVITY_EVENTS.forEach((event) =>
      document.addEventListener(event, onActivity, { passive: true }),
    );

    let canal: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && typeof window.BroadcastChannel === "function") {
      try {
        canal = new window.BroadcastChannel(CANAL_ACTIVIDAD);
        canal.onmessage = (evento: MessageEvent) => {
          if (evento.data?.tipo === "actividad") recibirActividadRemotaRef.current();
          if (evento.data?.tipo === "logout") cerrarRemotaRef.current();
        };
        canalActividadRef.current = canal;
      } catch {
        canal = null;
      }
    }

    const onStorage = (evento: StorageEvent) => {
      if (evento.key === CLAVE_ACTIVIDAD_LOCAL && evento.newValue) {
        recibirActividadRemotaRef.current();
      }
      if (evento.key === CLAVE_CIERRE_LOCAL && evento.newValue) {
        cerrarRemotaRef.current();
      }
    };
    window.addEventListener("storage", onStorage);

    startIdleTimerRef.current();
    return () => {
      ACTIVITY_EVENTS.forEach((event) => document.removeEventListener(event, onActivity));
      window.removeEventListener("storage", onStorage);
      canal?.close();
      canalActividadRef.current = null;
      clearAllTimers();
      modalOpenRef.current = false;
    };
  }, [sessionUserId]);

  if (!session) return null;

  return (
    <Dialog open={showAlert} onOpenChange={() => {}}>
      <DialogContent
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="sm:max-w-[425px] border-none bg-transparent shadow-none p-0"
      >
        <DialogTitle className="sr-only">Aviso de inactividad</DialogTitle>
        <DialogDescription className="sr-only">
          Notificación de cierre de sesión por inactividad
        </DialogDescription>
        <Card className="px-6 py-10 rounded-2xl z-[99999] font-bold text-center flex flex-col gap-4 border-2 border-red-500 shadow-2xl bg-white">
          <span className="text-4xl text-red-500">⚠️</span>
          <p className="text-xl">Tu sesión está por cerrarse por inactividad.</p>
          <span className="text-sm font-normal text-muted-foreground">
            Se cerrará automáticamente en {secondsLeft} segundos.
          </span>
          {errorExtension ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errorExtension}
            </p>
          ) : null}
          <div className="flex flex-col gap-2 mt-2">
            <Button
              type="button"
              className="cursor-pointer"
              onClick={handleStaySignedIn}
              disabled={extendiendo}
            >
              {extendiendo ? "Renovando sesión…" : "Permanecer en la sesión"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              onClick={handleLogout}
              disabled={extendiendo}
            >
              Cerrar sesión
            </Button>
          </div>
        </Card>
      </DialogContent>
    </Dialog>
  );
}
