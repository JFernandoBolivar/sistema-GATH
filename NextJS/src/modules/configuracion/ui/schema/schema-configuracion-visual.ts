import { z } from "zod";

const CARACTERES_NO_PERMITIDOS = /[<>]/;
const CARACTERES_CONTROL = /[\u0000-\u001f\u007f]/;

function campoTexto(min: number, max: number) {
  return z
    .string()
    .trim()
    .min(min, `Debe tener al menos ${min} caracteres.`)
    .max(max, `No puede superar ${max} caracteres.`)
    .refine(
      (valor) => !CARACTERES_CONTROL.test(valor) && !CARACTERES_NO_PERMITIDOS.test(valor),
      "Use texto legible sin HTML ni caracteres de control.",
    );
}

export const textosWebSchema = z.object({
  nombre_aplicacion: campoTexto(2, 40),
  nombre_institucion: campoTexto(2, 80),
  titulo_cabecera: campoTexto(3, 100),
  subtitulo_cabecera: campoTexto(3, 180),
  titulo_bienvenida: campoTexto(2, 120),
  texto_bienvenida: campoTexto(3, 240),
  titulo_dashboard: campoTexto(2, 100),
  subtitulo_dashboard: campoTexto(3, 180),
  titulo_navegador: campoTexto(3, 120),
  descripcion_navegador: campoTexto(3, 240),
  titulo_login: campoTexto(3, 100),
  modulo_admin_nombre: campoTexto(2, 60),
  modulo_admin_descripcion: campoTexto(3, 180),
  modulo_admin_alt: campoTexto(2, 125),
  modulo_trabajadores_nombre: campoTexto(2, 60),
  modulo_trabajadores_descripcion: campoTexto(3, 180),
  modulo_trabajadores_alt: campoTexto(2, 125),
  modulo_carnetizacion_nombre: campoTexto(2, 60),
  modulo_carnetizacion_descripcion: campoTexto(3, 180),
  modulo_carnetizacion_alt: campoTexto(2, 125),
  modulo_autogestion_nombre: campoTexto(2, 60),
  modulo_autogestion_descripcion: campoTexto(3, 180),
  modulo_autogestion_alt: campoTexto(2, 125),
});

export type TextosWebFormType = z.infer<typeof textosWebSchema>;

export const actualizarConfiguracionVisualSchema = z.object({
  tipoCintillo: z.enum(["GENERICO", "FIJO"]).optional(),
  colorFondo: z.preprocess(
    (valor) => (valor === "" ? null : valor),
    z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/, {
        message: "El color de fondo debe ser un hexadecimal válido (ej. #1E3A8A).",
      })
      .nullable()
      .optional(),
  ),
  textosWeb: textosWebSchema.optional(),
});

export type ActualizarConfiguracionVisualFormType = z.infer<typeof actualizarConfiguracionVisualSchema>;

export const campoLogoSchema = z.enum([
  "logo_principal_clave", "logo_secundario_clave", "cintillo_pie_clave",
  "logo_sistema_clave", "logo_login_clave", "fondo_login_clave",
  "fondo_dashboard_clave", "favicon_clave",
  "modulo_admin_clave", "modulo_trabajadores_clave",
  "modulo_carnetizacion_clave", "modulo_autogestion_clave",
]);
