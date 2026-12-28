import { getIdentidadPublica, urlVersionada } from "@/modules/configuracion/infrastructure/http/identidad-publica";

export default async function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const identidad = await getIdentidadPublica();
  const fondo = urlVersionada(identidad.imagenes.fondoLogin, identidad.version);
  return (
    <div
      className="grid min-h-dvh p-4 place-items-center bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url("${fondo}")` }}
    >
      {children}
    </div>
  );
}
