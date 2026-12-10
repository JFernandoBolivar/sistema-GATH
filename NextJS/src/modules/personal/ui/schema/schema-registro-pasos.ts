import { z } from "zod";

import { TEXTO_INSTITUCIONAL, TEXTO_INSTITUCIONAL_MSG } from "@/shared/domain/validation";
import { REGEX } from "@/shared/domain/validation";
import { serialCarnetPatriaZod } from "@/shared/domain/validation/serial-carnet-patria";
import { telefonoZod } from "@/shared/domain/validation/telefono";
import { contactoEmergenciaFormSchema } from "./schema-contacto-emergencia";
import { CORREO_MAX, DIRECCION_MAX, DIRECCION_MIN, cedulaZod, nombreZod } from "./reglas-personas";

/**
 * Schemas Zod por paso del wizard de registro (`/personal/registrar`), con los
 * mismos campos, reglas y mensajes que el legado
 * (`shared/schemas/employees/register/*`). El resultado combinado se mapea a
 * `GuardarEmpleadoInputDTO` con `registroPasosADTO` y la Server Action lo
 * revalida con `empleadoSchema` (contrato del servidor intacto).
 *
 * Opción "Otra" (id sentinela `-1` + `nueva_*_nombre`): igual que el legado
 * en Carrera, Mención, Institución y Capacitación; el alta real se resuelve
 * al finalizar el wizard (`altas-inline.ts`). El organismo de antecedentes
 * no tiene "Otra" en esta versión.
 */

const opcionalVacio = (v: unknown) => (v === "" ? undefined : v);

const correoOpcional = (mensaje: string) =>
  z.preprocess(
    opcionalVacio,
    z
      .string()
      .max(CORREO_MAX, { message: `El correo admite máximo ${CORREO_MAX} caracteres` })
      .regex(REGEX.EMAIL, { message: mensaje })
      .optional(),
  );

/** Los dos correos deben ser distintos cuando ambos están informados. */
const correosDistintos = <T extends { correo?: string; correoAlternativo?: string }>(d: T) => {
  const institucional = d.correo?.trim().toLowerCase();
  const alternativo = d.correoAlternativo?.trim().toLowerCase();
  return !institucional || !alternativo || institucional !== alternativo;
};

// --- Paso 1: Información básica -------------------------------------------
export const pasoBasicInfoBaseSchema = z.object({
  nacionalidad_id: z
    .number({ message: "Debe Seleccionar Una Nacionalidad" })
    .refine((val) => val !== 0, { message: "Debe Seleccionar Una Nacionalidad" }),
  cedulaidentidad: cedulaZod(),
  nombres: nombreZod("El nombre"),
  apellidos: nombreZod("El apellido"),
  file: z
    .custom<File | null>(
      (v) => v === null || v === undefined || (typeof File !== "undefined" && v instanceof File),
    )
    .nullable()
    .optional()
    .refine((file) => !file || file.size <= 5000000, {
      message: "El Tamaño Maximo De La Imagen Es 5MB",
    }),
  fecha_nacimiento: z
    .date({ message: "Debe Ingresar Una Fecha Requerida", required_error: "La Fecha Es Requerida" })
    .refine((date) => date <= new Date(), {
      message: "La Fecha De Nacimiento No Puede Ser En El Futuro",
    })
    .refine((date) => new Date().getFullYear() - date.getFullYear() >= 16, {
      message: "La Edad Mínima Es De 16 Años",
    }),
  sexoid: z.coerce
    .number({ message: "Debe Ingresar Un Sexo Valido", required_error: "El Sexo Es Requerido" })
    .refine((val) => val !== 0, { message: "Debe Seleccionar Un Sexo" }),
  estadoCivil: z
    .number({ message: "Debe Ingresar Un Estado Civil Valido" })
    .refine((val) => val !== 0, { message: "Debe Seleccionar Un Esttado Civil" }),
  correo: correoOpcional("Solo Se Permiten Correos"),
  correoAlternativo: correoOpcional("El correo alternativo no es válido"),
  telefono_habitacion: telefonoZod({ tipo: "cualquiera" }),
  telefono_movil: telefonoZod({ tipo: "movil" }),
  carnet_patria: z.preprocess(
    opcionalVacio,
    z
      .string()
      .regex(REGEX.DIGITS, { message: "El código del Carnet de la Patria solo admite números" })
      .min(10, { message: "El código del Carnet de la Patria debe tener 10 dígitos" })
      .max(10, { message: "El código del Carnet de la Patria debe tener 10 dígitos" })
      .optional(),
  ),
  carnet_patria_serial: z.preprocess(opcionalVacio, serialCarnetPatriaZod()),
  contacto_emergencia: z
    .array(contactoEmergenciaFormSchema)
    .max(5, { message: "Máximo 5 contactos de emergencia" })
    .optional(),
});

export const pasoBasicInfoSchema = pasoBasicInfoBaseSchema.refine(correosDistintos, {
  message: "El correo alternativo debe ser distinto del institucional",
  path: ["correoAlternativo"],
});
export type PasoBasicInfoType = z.infer<typeof pasoBasicInfoSchema>;

// --- Paso 2: Formación académica ------------------------------------------
const nombreNuevo = (id: number | undefined, nombre: string | undefined) =>
  id !== -1 || !!nombre?.trim();

export const formacionAcademicaPasoItemSchema = z
  .object({
    nivel_Academico_id: z
      .number({
        message: "Debe Seleccionar un Nivel Academico",
        required_error: "Este Campo Es Requerido",
      })
      .min(1, { message: "Debe Seleccionar un Nivel Academico" }),
    carrera_id: z.number({ message: "Debe Ingresar Información Valida" }).optional(),
    nueva_carrera_nombre: z
      .string()
      .refine((valor) => !valor || (TEXTO_INSTITUCIONAL.test(valor) && /\p{L}/u.test(valor)), {
        message: TEXTO_INSTITUCIONAL_MSG,
      })
      .optional(),
    mencion_id: z.number({ message: "Debe Ingresar Información Valida" }).optional(),
    nueva_mencion_nombre: z
      .string()
      .refine((valor) => !valor || (TEXTO_INSTITUCIONAL.test(valor) && /\p{L}/u.test(valor)), {
        message: TEXTO_INSTITUCIONAL_MSG,
      })
      .optional(),
    institucion_id: z.number({ message: "Debe seleccionar una institución" }).optional(),
    nueva_institucion_nombre: z
      .string()
      .refine((valor) => !valor || (TEXTO_INSTITUCIONAL.test(valor) && /\p{L}/u.test(valor)), {
        message: TEXTO_INSTITUCIONAL_MSG,
      })
      .optional(),
  })
  .refine((d) => nombreNuevo(d.carrera_id, d.nueva_carrera_nombre), {
    message: "Debe escribir el nombre de la nueva carrera",
    path: ["nueva_carrera_nombre"],
  })
  .refine((d) => nombreNuevo(d.institucion_id, d.nueva_institucion_nombre), {
    message: "Debe escribir el nombre de la nueva institución",
    path: ["nueva_institucion_nombre"],
  })
  .refine((d) => nombreNuevo(d.mencion_id, d.nueva_mencion_nombre), {
    message: "Debe escribir el nombre de la nueva mención",
    path: ["nueva_mencion_nombre"],
  })
  .refine(
    (d) =>
      !(d.carrera_id != null && d.carrera_id > 0) ||
      (d.institucion_id != null && d.institucion_id > 0) ||
      (d.institucion_id === -1 && !!d.nueva_institucion_nombre?.trim()),
    { message: "Debe seleccionar una institución", path: ["institucion_id"] },
  );
export const pasoAcademySchema = z.object({
  formacion_academica: z.array(formacionAcademicaPasoItemSchema).optional(),
});
export type PasoAcademyType = z.infer<typeof pasoAcademySchema>;

// --- Paso 3: Formación complementaria -------------------------------------
export const formacionComplementariaPasoItemSchema = z
  .object({
    capacitacion_id: z
      .number({ message: "Debe seleccionar una capacitación" })
      .refine((val) => val === -1 || val >= 1, { message: "Debe seleccionar una capacitación" }),
    nueva_capacitacion_nombre: z.string().optional(),
    institucion_id: z
      .number({ message: "Debe seleccionar una institución" })
      .refine((val) => val === -1 || val >= 1, { message: "Debe seleccionar una institución" }),
    nueva_institucion_nombre: z
      .string()
      .refine((valor) => !valor || (TEXTO_INSTITUCIONAL.test(valor) && /\p{L}/u.test(valor)), {
        message: TEXTO_INSTITUCIONAL_MSG,
      })
      .optional(),
    procedencia_id: z
      .number({ message: "Debe seleccionar una procedencia" })
      .min(1, { message: "Debe seleccionar una procedencia" }),
    horas_completadas: z.string().optional(),
    grupo_id: z.number().optional(),
    fecha_inicio: z.date({ message: "Debe Ingresar Información Valida" }).optional(),
    fecha_fin: z.date({ message: "Debe Ingresar Información Valida" }).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.fecha_inicio && d.fecha_fin && d.fecha_fin < d.fecha_inicio) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "La fecha de fin no puede ser anterior a la de inicio",
        path: ["fecha_fin"],
      });
    }
    if (d.fecha_inicio && !d.fecha_fin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Debe seleccionar una fecha de fin",
        path: ["fecha_fin"],
      });
    }
    if (d.fecha_fin && !d.fecha_inicio) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Debe seleccionar una fecha de inicio",
        path: ["fecha_inicio"],
      });
    }
    if (!nombreNuevo(d.institucion_id, d.nueva_institucion_nombre)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Debe escribir el nombre de la nueva institución",
        path: ["nueva_institucion_nombre"],
      });
    }
    if (!nombreNuevo(d.capacitacion_id, d.nueva_capacitacion_nombre)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Debe escribir el nombre de la nueva capacitación",
        path: ["nueva_capacitacion_nombre"],
      });
    }
  });
export const pasoSupplementaryTrainingSchema = z.object({
  formacion_complementaria: z.array(formacionComplementariaPasoItemSchema).optional(),
});
export type PasoSupplementaryTrainingType = z.infer<typeof pasoSupplementaryTrainingSchema>;

// --- Paso 4: Antecedentes en la Administración Pública --------------------
export const antecedentePasoItemSchema = z
  .object({
    fecha_ingreso: z.date().optional(),
    fecha_egreso: z.date().optional(),
    organismo_id: z.number({ message: "Seleccione un organismo" }).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.fecha_ingreso && d.fecha_egreso) {
      if (d.fecha_egreso <= d.fecha_ingreso) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "La Fecha De Egreso No Puede Ser Anterior A La Fecha De Ingreso",
          path: ["fecha_egreso"],
        });
      }
      if (d.organismo_id === undefined || d.organismo_id === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Debe seleccionar un organismo",
          path: ["organismo_id"],
        });
      }
    }
    if (d.fecha_ingreso && !d.fecha_egreso) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Debe Seleccionar Una Fecha De Egreso",
        path: ["fecha_egreso"],
      });
    }
    if (d.fecha_egreso && !d.fecha_ingreso) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Debe Seleccionar Una Fecha De Ingreso",
        path: ["fecha_ingreso"],
      });
    }
  });
export const pasoBackgroundSchema = z.object({
  antecedentes: z.array(antecedentePasoItemSchema).optional(),
});
export type PasoBackgroundType = z.infer<typeof pasoBackgroundSchema>;

// --- Paso 5: Perfil de salud ----------------------------------------------
export const pasoHealthSchema = z.object({
  perfil_salud: z.object({
    grupoSanguineo: z
      .number({ message: "Debe seleccionar un grupo sanguíneo" })
      .refine((valor) => valor > 0, { message: "Debe seleccionar un grupo sanguíneo" }),
    patologiaCronica: z.array(z.number()).optional(),
    alergias: z.array(z.number()).optional(),
    discapacidad: z.array(z.number()).optional(),
  }),
});
export type PasoHealthType = z.infer<typeof pasoHealthSchema>;

// --- Paso 6: Vestimenta ---------------------------------------------------
export const pasoPhysicalProfileSchema = z.object({
  perfil_fisico: z.object({
    tallaCamisa: z
      .number({ message: "Debe seleccionar una talla de camisa" })
      .min(1, "Debe seleccionar una talla de camisa"),
    tallaPantalon: z
      .number({ message: "Debe seleccionar una talla de pantalón" })
      .min(1, "Debe seleccionar una talla de pantalón"),
    tallaZapatos: z
      .number({ message: "Debe seleccionar una talla de zapatos" })
      .min(1, "Debe seleccionar una talla de zapatos"),
    tallaChaqueta: z.number({ message: "Debe seleccionar una talla de chaqueta" }).optional(),
  }),
});
export type PasoPhysicalProfileType = z.infer<typeof pasoPhysicalProfileSchema>;

// --- Paso 7: Vivienda -----------------------------------------------------
/** O40: Venezuela exige la ubicación completa; otro país exige ciudad o región. */
export function crearPasoDwellingSchema(esVenezuela = true) {
  return z
    .object({
      datos_vivienda: z.object({
        pais_id: z.number().optional(),
        ciudad_region: z
          .string()
          .trim()
          .max(120, "La ciudad o región admite máximo 120 caracteres")
          .optional(),
        direccion_exacta: z
          .string({
            message: "Debe Ingresar Información Valida",
            required_error: "Este Campo Es Requerido",
          })
          .trim()
          .min(DIRECCION_MIN, `La dirección debe tener al menos ${DIRECCION_MIN} caracteres`)
          .max(DIRECCION_MAX, `La dirección admite máximo ${DIRECCION_MAX} caracteres`),
        estado_id: z.number().optional(),
        municipio_id: z.number().optional(),
        parroquia: z.number().optional(),
        condicion_vivienda_id: z
          .number({
            message: "Debe Ingresar Información Valida",
            required_error: "Este Campo Es Requerido",
          })
          .min(1, "Debe Seleccionar Una Condicion De Vivienda"),
        codigo_postal_id: z.number().optional(),
      }),
    })
    .superRefine(({ datos_vivienda: v }, ctx) => {
      if (esVenezuela) {
        for (const [campo, mensaje] of [
          ["estado_id", "Debe Seleccionar Un Estado"],
          ["municipio_id", "Debe Seleccionar Un Municipio"],
          ["parroquia", "Debe Seleccionar Una Parroquia"],
          ["codigo_postal_id", "Seleccione un código postal"],
        ] as const) {
          if (!v[campo]) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["datos_vivienda", campo],
              message: mensaje,
            });
          }
        }
      } else if (!v.ciudad_region?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["datos_vivienda", "ciudad_region"],
          message: "Indique la ciudad o región",
        });
      }
    });
}

/** Esquema por defecto (Venezuela): conserva el formulario actual de activos. */
export const pasoDwellingSchema = crearPasoDwellingSchema(true);
export type PasoDwellingType = z.infer<typeof pasoDwellingSchema>;

export type RegistroPasosType = PasoBasicInfoType &
  PasoAcademyType &
  PasoSupplementaryTrainingType &
  PasoBackgroundType &
  PasoHealthType &
  PasoPhysicalProfileType &
  PasoDwellingType;
