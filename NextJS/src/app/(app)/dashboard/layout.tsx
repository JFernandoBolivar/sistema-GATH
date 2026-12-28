/**
 * Layout del dashboard principal (restaurado de `(protected)/dashboard/layout.tsx`).
 *
 * El `SessionProvider` y el `Toaster` que tenía el layout original ya viven en
 * `src/app/(app)/layout.tsx`, que envuelve esta ruta; aquí solo se conserva el
 * contenedor visual para no duplicar proveedores ni toasts.
 */
import { getIdentidadPublica, urlVersionada } from "@/modules/configuracion/infrastructure/http/identidad-publica";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const identidad = await getIdentidadPublica();
  const fondo = urlVersionada(identidad.imagenes.fondoDashboard, identidad.version);
  return (
    <main
      className="flex min-h-svh flex-col items-center justify-center bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url("${fondo}")` }}
    >
      {children}
    </main>
  );
}
