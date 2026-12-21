"use client";

/**
 * Bloque principal del egreso de pasivo: buscar por cédula y mostrar el pasivo
 * elegido en una tarjeta resumen con la opción «Cambiar». Es de presentación:
 * la consulta la hace la pantalla que lo usa.
 */
import { UserSearch } from "lucide-react";

import { SelectorPersonaCedula } from "@/shared/components/selector-persona-cedula";

export interface PasivoSeleccionado {
  nombreCompleto: string;
  cedula: string;
  tipoPasivo?: string | null;
}

interface SelectorPasivoProps {
  pasivo: PasivoSeleccionado | null;
  buscando: boolean;
  /** Mensaje de «sin resultados» o de fallo de la consulta. */
  error: string | null;
  onBuscar: (cedula: string) => void;
  onCambiar: () => void;
}

export function SelectorPasivo({
  pasivo,
  buscando,
  error,
  onBuscar,
  onCambiar,
}: SelectorPasivoProps) {
  return (
    <SelectorPersonaCedula
      persona={
        pasivo
          ? {
              nombreCompleto: pasivo.nombreCompleto,
              cedula: pasivo.cedula,
              tipo: pasivo.tipoPasivo,
            }
          : null
      }
      buscando={buscando}
      error={error}
      onBuscar={onBuscar}
      onCambiar={onCambiar}
      titulo="Pasivo a egresar"
      ayuda="Escriba la cédula del jubilado o pensionado para cargar sus datos y registrar el egreso."
      etiquetaSeleccionado="Pasivo seleccionado"
      ariaLabelBuscar="Buscar pasivo"
      ariaLabelSeleccionado="Pasivo seleccionado"
      icono={UserSearch}
    />
  );
}

export default SelectorPasivo;
