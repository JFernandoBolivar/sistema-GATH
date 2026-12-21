"use client";

import { useId, useState, type ReactNode } from "react";

import { Field } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LIMITES_TEXTO } from "@/shared/domain/validation/limites-texto";
import { limpiarTextoMotivo, validarTextoMotivo } from "@/shared/domain/validation/motivo";

import { DialogoConfirmacion } from "./dialogo-confirmacion";

interface Props {
  abierto: boolean;
  titulo: string;
  descripcion?: ReactNode;
  etiquetaConfirmar: string;
  ayuda?: string;
  peligro?: boolean;
  pendiente?: boolean;
  /** Error de la operación: se muestra dentro del diálogo para que la persona sepa por qué no se aplicó. */
  error?: string | null;
  onLimpiarError?: () => void;
  onConfirmar: (motivo: string) => void;
  onCancelar: () => void;
  children?: ReactNode;
}

/**
 * Modal para acciones que exigen motivo. Incluye validación de mínimo/máximo y
 * contador de caracteres; el diálogo permanece abierto si la validación o el
 * servidor rechazan la operación. Debe montarse solo mientras está abierto.
 */
export function DialogoMotivoAccion({
  abierto,
  titulo,
  descripcion,
  etiquetaConfirmar,
  ayuda = "Explique el motivo; quedará registrado en la bitácora (mínimo 10 caracteres).",
  peligro = false,
  pendiente = false,
  error,
  onLimpiarError,
  onConfirmar,
  onCancelar,
  children,
}: Props) {
  const id = useId();
  const [motivo, setMotivo] = useState("");
  const [tocado, setTocado] = useState(false);

  const errorValidacion = tocado ? validarTextoMotivo(motivo) : null;
  const errorVisible = errorValidacion ?? error;

  function confirmar() {
    setTocado(true);
    if (!validarTextoMotivo(motivo)) onConfirmar(motivo.trim());
  }

  return (
    <DialogoConfirmacion
      abierto={abierto}
      titulo={titulo}
      descripcion={descripcion}
      etiquetaConfirmar={etiquetaConfirmar}
      peligro={peligro}
      pendiente={pendiente}
      error={errorVisible}
      onConfirmar={confirmar}
      onCancelar={onCancelar}
    >
      <Field data-invalid={!!errorVisible}>
        <Label htmlFor={id}>
          Motivo <span className="text-xs font-normal text-muted-foreground">(obligatorio)</span>
        </Label>
        <Textarea
          id={id}
          value={motivo}
          minLength={LIMITES_TEXTO.motivo.min}
          maxLength={LIMITES_TEXTO.motivo.max}
          rows={3}
          placeholder="Explique el motivo del cambio…"
          aria-invalid={!!errorVisible || undefined}
          aria-describedby={`${id}-ayuda`}
          disabled={pendiente}
          onBlur={() => setTocado(true)}
          onChange={(evento) => {
            setMotivo(limpiarTextoMotivo(evento.target.value));
            onLimpiarError?.();
          }}
          className="min-h-24 bg-white"
        />
        <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">
          {ayuda} Use letras, números y signos de puntuación básicos.
        </p>
      </Field>
      {children}
    </DialogoConfirmacion>
  );
}
