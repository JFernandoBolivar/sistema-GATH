"use client";

import { Button } from "@/shared/ui/components/button";
import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

import { limpiarCookiesAuthAction } from "@/modules/auth/infrastructure/actions/auth-actions";
import { recargarSiVersionDesfasada } from "@/shared/lib/version-desfasada";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Pestaña abierta durante un despliegue: recargar trae el build nuevo.
    if (recargarSiVersionDesfasada(error)) return;
    if (error.name === "AuthSessionExpiredError" || error.message?.includes("Sesión expirada")) {
      limpiarCookiesAuthAction().then(({ destino }) => {
        window.location.href = destino;
      });
    }
  }, [error]);

  const handleClearAndReload = async () => {
    const { destino } = await limpiarCookiesAuthAction();
    window.location.href = destino;
  };

  return (
    <html lang="es">
      <body>
        <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
          <div className="max-w-md w-full p-4">
            <div
              role="alert"
              className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl border border-white/20 p-5 sm:p-8 text-center"
            >
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
                <AlertTriangle className="size-8 text-red-300" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-white mb-2">
                No pudimos cargar la aplicación
              </h1>
              <p className="text-slate-300 mb-6 text-sm">
                Ocurrió un error inesperado al cargar la aplicación. Puede deberse a una sesión
                expirada o a datos inconsistentes. Intente de nuevo; si el problema continúa, vuelva
                a iniciar sesión.
              </p>
              <div className="flex flex-col gap-3">
                <Button variant="default" onClick={() => reset()} className="w-full min-h-11">
                  Reintentar
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleClearAndReload}
                  className="w-full min-h-11"
                >
                  Cerrar sesión y volver al inicio
                </Button>
              </div>
              {process.env.NODE_ENV === "development" && (
                <details className="mt-6 text-left">
                  <summary className="text-sm text-slate-400 cursor-pointer hover:text-slate-300">
                    Detalles del error
                  </summary>
                  <pre className="mt-2 text-xs text-red-300 bg-black/30 p-3 rounded-lg overflow-auto max-h-32">
                    {error.message}
                    {error.digest && `\nReferencia: ${error.digest}`}
                  </pre>
                </details>
              )}
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
