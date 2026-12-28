"use client";

import { urlVersionada } from "@/modules/configuracion/domain/identidad-publica";
import { useIdentidad } from "@/shared/ui/components/identidad-provider";

/** Logo configurable del sidebar / cabeceras; cae al asset institucional por defecto. */
export function LogoInstitucional({
  className,
  width = 150,
  height = 98,
  alt,
}: {
  className?: string;
  width?: number;
  height?: number;
  alt?: string;
}) {
  const { imagenes, textos, version } = useIdentidad();
  return (
    // eslint-disable-next-line @next/next/no-img-element -- URL dinámica servida por la API
    <img
      src={urlVersionada(imagenes.logoSistema, version)}
      alt={alt ?? `Logo de ${textos.nombreInstitucion}`}
      width={width}
      height={height}
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
}
