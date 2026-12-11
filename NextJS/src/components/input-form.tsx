import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "./ui/form";
import { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { Input } from "./ui/input";
import { cn } from "@/lib/utils";

interface Props<T extends FieldValues> {
  form: UseFormReturn<T>;
  nameInput: Path<T>;
  label: string;
  placeholder?: string;
  description?: string;
  type: string;
  className?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength?: number;
  /** Limpia o transforma el valor mientras se escribe (p. ej. quitar símbolos). */
  normalizar?: (valor: string) => string;
  /** Muestra el valor en mayúsculas (los nombres se guardan así). */
  mayusculas?: boolean;
}
export default function InputForm<T extends FieldValues>({
  form,
  nameInput,
  label,
  description,
  placeholder,
  type,
  className,
  inputMode,
  maxLength,
  normalizar,
  mayusculas,
}: Props<T>) {
  return (
    <>
      <FormField
        name={nameInput}
        control={form.control}
        render={({ field }) => (
          <FormItem className={cn(className)}>
            <FormLabel>{label}</FormLabel>
            <FormControl>
              <Input
                {...field}
                placeholder={placeholder}
                type={type}
                inputMode={inputMode}
                maxLength={maxLength}
                className={mayusculas ? "uppercase" : undefined}
                onChange={(evento) =>
                  field.onChange(normalizar ? normalizar(evento.target.value) : evento.target.value)
                }
              />
            </FormControl>
            {description !== undefined && (
              <FormDescription>{description}</FormDescription>
            )}
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
