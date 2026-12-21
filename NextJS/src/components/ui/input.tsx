import * as React from "react";

import { cn } from "@/lib/utils";
import {
  esSoloLetras,
  limpiarDecimal,
  limpiarEntero,
  limpiarHexadecimal,
  limpiarSoloLetras,
  limpiarTelefono,
} from "@/shared/domain/validation";

export interface InputProps extends React.ComponentPropsWithoutRef<"input"> {
  /** Fuerza un entero (solo dígitos; admite signo solo si `permitirNegativo`). */
  soloNumeros?: boolean;
  /** Permite un separador decimal (punto) y dígitos. */
  permitirDecimales?: boolean;
  /** Permite signo negativo al inicio (por defecto, solo si `min < 0`). */
  permitirNegativo?: boolean;
  /** Restringe a letras, espacios y signos propios de nombres (sin cifras). */
  soloLetras?: boolean;
  /** Restringe a color hexadecimal `#RRGGBB`. */
  soloHexadecimal?: boolean;
}

type ReglaEntrada =
  | { tipo: "numero"; decimales: boolean; permitirNegativo: boolean }
  | { tipo: "telefono" }
  | { tipo: "letras" }
  | { tipo: "hex" }
  | { tipo: "texto" };

const CAMPOS_NUMERICOS =
  /^(cedula|cedulaidentidad|cedulaFamiliar|cedulaEmpleado|cedula_empleado|cedula_titular|cedulaTitular|carnetPatria|carnet_patria|codigoPostal|codigo_postal|anos|anios|edad|dias|plazoDias|monto|cantidad|numero|nro)$/i;
const CAMPOS_TELEFONO =
  /^(telefono|telefonoMovil|telefonoHabitacion|telefono_movil|telefono_habitacion|celular|whatsapp)$/i;
const CAMPOS_LETRAS =
  /^(nombres|apellidos|primerNombre|segundoNombre|primerApellido|segundoApellido|nombreEmpleado|nombreFamiliar|nombre_completo|nombreCompleto)$/i;

function claveDeCampo(props: React.ComponentPropsWithoutRef<"input">): string {
  const nombre = typeof props.name === "string" ? props.name : "";
  const id = typeof props.id === "string" ? props.id : "";
  const clave = (nombre || id).split(".").pop() ?? "";
  return clave.trim();
}

function resolverRegla(props: React.ComponentPropsWithoutRef<"input"> & InputProps): ReglaEntrada {
  const {
    type,
    inputMode,
    step,
    min,
    soloNumeros,
    permitirDecimales,
    permitirNegativo,
    soloLetras,
    soloHexadecimal,
  } = props;
  if (["file", "color", "checkbox", "radio", "hidden"].includes(type ?? "")) {
    return { tipo: "texto" };
  }
  if (soloHexadecimal) return { tipo: "hex" };
  if (soloLetras) return { tipo: "letras" };

  const clave = claveDeCampo(props);
  const esNumeroPorTipo = type === "number" || inputMode === "numeric" || inputMode === "decimal";
  const esNumeroPorNombre = CAMPOS_NUMERICOS.test(clave);
  if (soloNumeros || permitirDecimales || esNumeroPorTipo || esNumeroPorNombre) {
    const stepIndicaDecimal =
      (typeof step === "string" && (step === "any" || step.includes("."))) ||
      (typeof step === "number" && Number.isFinite(step) && !Number.isInteger(step));
    const decimales =
      permitirDecimales ??
      (soloNumeros ? false : inputMode === "decimal" || (type === "number" && stepIndicaDecimal));
    const minNumerico = typeof min === "number" ? min : Number(min);
    const negativo = permitirNegativo ?? (Number.isFinite(minNumerico) && minNumerico < 0);
    return { tipo: "numero", decimales, permitirNegativo: negativo };
  }
  if (type === "tel" || CAMPOS_TELEFONO.test(clave)) {
    return { tipo: "telefono" };
  }
  if (CAMPOS_LETRAS.test(clave)) return { tipo: "letras" };
  return { tipo: "texto" };
}

function sanear(valor: string, regla: ReglaEntrada, maxLength?: number): string {
  let limpio = valor;
  if (regla.tipo === "numero") {
    limpio = regla.decimales
      ? limpiarDecimal(limpio, regla.permitirNegativo)
      : limpiarEntero(limpio, regla.permitirNegativo);
  } else if (regla.tipo === "telefono") {
    limpio = limpiarTelefono(limpio);
  } else if (regla.tipo === "letras") {
    limpio = limpiarSoloLetras(limpio);
  } else if (regla.tipo === "hex") {
    limpio = limpiarHexadecimal(limpio).slice(0, maxLength ?? 7);
  }
  if (typeof maxLength === "number" && maxLength > 0 && limpio.length > maxLength) {
    limpio = limpio.slice(0, maxLength);
  }
  return limpio;
}

function clavePermitida(
  key: string,
  valorActual: string,
  regla: ReglaEntrada,
  maxLength?: number,
): boolean {
  if (key.length !== 1) return true;
  if (regla.tipo === "numero") {
    if (/\d/.test(key)) {
      return !(typeof maxLength === "number" && maxLength > 0 && valorActual.length >= maxLength);
    }
    if (regla.decimales && key === ".") return !valorActual.includes(".");
    if (regla.permitirNegativo && key === "-") {
      return !valorActual.includes("-");
    }
    return false;
  }
  if (regla.tipo === "telefono") {
    if (/\d/.test(key)) return true;
    if (key === "+" && !valorActual.includes("+")) return true;
    return false;
  }
  if (regla.tipo === "letras") return esSoloLetras(key);
  if (regla.tipo === "hex") return /[0-9a-fA-F#]/.test(key);
  return true;
}

function aplicarValorNativo(input: HTMLInputElement, valor: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, valor);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    className,
    type = "text",
    soloNumeros,
    permitirDecimales,
    permitirNegativo,
    soloLetras,
    soloHexadecimal,
    onChange,
    onKeyDown,
    onPaste,
    onWheel,
    ...props
  },
  ref,
) {
  const regla = resolverRegla({
    ...props,
    type,
    soloNumeros,
    permitirDecimales,
    permitirNegativo,
    soloLetras,
    soloHexadecimal,
  });
  const maxLength = props.maxLength;

  return (
    <input
      ref={ref}
      type={type}
      inputMode={
        props.inputMode ??
        (regla.tipo === "numero"
          ? regla.decimales
            ? "decimal"
            : "numeric"
          : regla.tipo === "telefono"
            ? "tel"
            : undefined)
      }
      data-slot="input"
      data-regla-entrada={regla.tipo}
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input h-11 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className,
      )}
      onChange={(event) => {
        if (regla.tipo !== "texto") {
          const actual = event.currentTarget.value;
          const limpio = sanear(actual, regla, maxLength);
          if (limpio !== actual) {
            event.currentTarget.value = limpio;
          }
        }
        onChange?.(event);
      }}
      onKeyDown={(event) => {
        if (
          regla.tipo !== "texto" &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          !clavePermitida(event.key, event.currentTarget.value, regla, maxLength)
        ) {
          event.preventDefault();
          return;
        }
        onKeyDown?.(event);
      }}
      onPaste={(event) => {
        if (regla.tipo !== "texto") {
          const pegado = event.clipboardData.getData("text");
          const input = event.currentTarget;
          const inicio = input.selectionStart ?? input.value.length;
          const fin = input.selectionEnd ?? input.value.length;
          const valorSiguiente = input.value.slice(0, inicio) + pegado + input.value.slice(fin);
          const limpio = sanear(valorSiguiente, regla, maxLength);
          event.preventDefault();
          aplicarValorNativo(input, limpio);
          return;
        }
        onPaste?.(event);
      }}
      onWheel={(event) => {
        if (type === "number" && document.activeElement === event.currentTarget) {
          event.currentTarget.blur();
        }
        onWheel?.(event);
      }}
      {...props}
    />
  );
});

Input.displayName = "Input";

export { Input };
