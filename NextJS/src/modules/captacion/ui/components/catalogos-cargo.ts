"use client";

import { useEffect, useState } from "react";

import type { ComboboxOption } from "@/shared/ui/components/combobox";

export interface Item {
  id: number;
  nombre: string;
  codigo?: string;
}

export const aOpciones = (items: Item[]): ComboboxOption[] =>
  items.map((i) => ({
    value: String(i.id),
    label: i.codigo ? `${i.codigo} - ${i.nombre}` : i.nombre,
  }));

/** Lista hija de una cascada: se carga al elegir el padre y se descarta sola al cambiarlo. */
export function useHijos(padreId: number | null, cargar: (id: number) => Promise<Item[]>) {
  const [estado, setEstado] = useState<{ id: number | null; items: Item[] }>({ id: null, items: [] });
  useEffect(() => {
    if (!padreId) return;
    let activo = true;
    cargar(padreId)
      .then((items) => activo && setEstado({ id: padreId, items }))
      .catch(() => activo && setEstado({ id: padreId, items: [] }));
    return () => {
      activo = false;
    };
  }, [padreId, cargar]);
  const listo = padreId !== null && estado.id === padreId;
  return { items: listo ? estado.items : [], cargando: padreId !== null && !listo };
}
