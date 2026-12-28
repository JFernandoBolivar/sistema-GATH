"use client";

import { createContext, useContext, type ReactNode } from "react";

import {
  IDENTIDAD_PUBLICA_DEFECTO,
  type IdentidadPublica,
} from "@/modules/configuracion/domain/identidad-publica";

const IdentidadContext = createContext<IdentidadPublica>(IDENTIDAD_PUBLICA_DEFECTO);

export function IdentidadProvider({
  identidad,
  children,
}: Readonly<{ identidad: IdentidadPublica; children: ReactNode }>) {
  return <IdentidadContext.Provider value={identidad}>{children}</IdentidadContext.Provider>;
}

export function useIdentidad(): IdentidadPublica {
  return useContext(IdentidadContext);
}
