import { useEffect, useRef } from "react";
import { useWatch, type FieldValues, type UseFormReturn } from "react-hook-form";

/**
 * Reporta al wizard los cambios del formulario del paso actual.
 * Se salta el primer render para no guardar los valores iniciales como si
 * fueran una edición del usuario.
 */
export function useAutoguardadoPaso<T extends FieldValues>(
  form: UseFormReturn<T>,
  onCambio?: (valores: Partial<T>) => void,
) {
  const valores = useWatch({ control: form.control });
  const primera = useRef(true);
  const callback = useRef(onCambio);

  useEffect(() => {
    callback.current = onCambio;
  }, [onCambio]);

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    if (!form.formState.isDirty) return;
    callback.current?.(valores as Partial<T>);
  }, [valores, form.formState.isDirty]);
}
