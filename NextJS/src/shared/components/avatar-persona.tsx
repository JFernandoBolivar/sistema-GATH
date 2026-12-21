"use client";

/**
 * Avatar de una persona: muestra su fotografía institucional si existe y, si
 * no tiene o falla la carga, deja las iniciales visibles como respaldo. Las
 * iniciales permanecen debajo de la foto para evitar saltos de diseño y
 * conservar el respaldo accesible en pruebas sin red.
 */
import { useState } from "react";

import { cn } from "@/lib/utils";

function inicialesPersona(nombre: string): string {
  const partes = nombre.replace(/,/g, " ").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

export function AvatarPersona({
  cedula,
  nombre,
  className,
}: {
  cedula?: string | null;
  nombre: string;
  className?: string;
}) {
  const [cedulaConError, setCedulaConError] = useState<string | null>(null);
  const cedulaLimpia = cedula?.trim() ?? "";
  const mostrarFoto = Boolean(cedulaLimpia) && cedulaConError !== cedulaLimpia;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-lg font-semibold text-primary",
        className,
      )}
    >
      <span>{inicialesPersona(nombre)}</span>
      {mostrarFoto ? (
        // Foto autenticada del mismo origen; `next/image` no reenviaría cookies.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/v1/personal/${encodeURIComponent(cedulaLimpia)}/foto/`}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="absolute inset-0 size-full object-cover"
          onError={() => setCedulaConError(cedulaLimpia)}
        />
      ) : null}
    </div>
  );
}

export default AvatarPersona;
