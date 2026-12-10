"use client";

import type { Control, Path } from "react-hook-form";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ConfigBloquesVentana1, ValoresVentana1 } from "../domain/ventana1";

interface Props {
  control: Control<ValoresVentana1>;
  config?: ConfigBloquesVentana1;
}

function Campo({
  control, name, etiqueta, requerido, ayuda, textarea, type = "text", placeholder,
}: {
  control: Control<ValoresVentana1>;
  name: Path<ValoresVentana1>;
  etiqueta: string;
  requerido: boolean;
  ayuda?: string;
  textarea?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>
            {etiqueta}
            {requerido ? <span className="text-destructive" aria-hidden> *</span> : null}
          </FormLabel>
          <FormControl>
            {textarea ? (
              <Textarea {...field} value={typeof field.value === "string" ? field.value : ""} rows={3} className="text-base" placeholder={placeholder} />
            ) : (
              <Input {...field} value={typeof field.value === "string" ? field.value : ""} type={type} className="h-11 text-base" placeholder={placeholder} />
            )}
          </FormControl>
          {ayuda ? <FormDescription>{ayuda}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      <div className="mt-3 grid gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Bloques opcionales de la Ventana 1 según la configuración del período (A5). */
export function SeccionBloquesVentana1({ control, config }: Props) {
  if (!config) return null;
  return (
    <>
      {config.academico !== "OCULTO" ? (
        <Bloque titulo="Formación académica">
          <Campo control={control} name="bloques.academico.nivel" etiqueta="Nivel académico" requerido={config.academico === "OBLIGATORIO"} placeholder="Ej. Universitario, TSU, Bachiller" />
          <Campo control={control} name="bloques.academico.titulo" etiqueta="Título o carrera" requerido={config.academico === "OBLIGATORIO"} />
          <Campo control={control} name="bloques.academico.institucion" etiqueta="Institución" requerido={config.academico === "OBLIGATORIO"} />
          <Campo control={control} name="bloques.academico.anio" etiqueta="Año de graduación" requerido={false} placeholder="AAAA" />
        </Bloque>
      ) : null}

      {config.experiencia !== "OCULTO" ? (
        <Bloque titulo="Experiencia laboral">
          <Campo control={control} name="bloques.experiencia.empresa" etiqueta="Empresa u organismo" requerido={config.experiencia === "OBLIGATORIO"} />
          <Campo control={control} name="bloques.experiencia.cargo" etiqueta="Cargo" requerido={config.experiencia === "OBLIGATORIO"} />
          <Campo control={control} name="bloques.experiencia.desde" etiqueta="Desde" requerido={false} type="date" />
          <Campo control={control} name="bloques.experiencia.hasta" etiqueta="Hasta" requerido={false} type="date" />
          <Campo control={control} name="bloques.experiencia.funciones" etiqueta="Funciones principales" requerido={false} textarea />
        </Bloque>
      ) : null}

      {config.cv !== "OCULTO" ? (
        <Bloque titulo="Currículum (CV)">
          <Campo control={control} name="bloques.cv.url" etiqueta="Enlace del CV" requerido={config.cv === "OBLIGATORIO"} placeholder="https://…" ayuda="Enlace a un PDF o a tu perfil profesional." />
        </Bloque>
      ) : null}

      {config.disponibilidad !== "OCULTO" ? (
        <Bloque titulo="Disponibilidad">
          <Campo control={control} name="bloques.disponibilidad.fecha" etiqueta="Disponible desde" requerido={false} type="date" />
          <Campo control={control} name="bloques.disponibilidad.modalidad" etiqueta="Modalidad" requerido={config.disponibilidad === "OBLIGATORIO"} placeholder="Presencial, híbrida, remota" />
          <Campo control={control} name="bloques.disponibilidad.movilidad" etiqueta="Movilidad" requerido={false} placeholder="Ej. Dispuesto a viajar" />
        </Bloque>
      ) : null}

      {config.idiomas !== "OCULTO" ? (
        <Bloque titulo="Idiomas">
          <Campo control={control} name="bloques.idiomas" etiqueta="Idiomas" requerido={config.idiomas === "OBLIGATORIO"} textarea ayuda="Un idioma por línea: Idioma | Nivel. Ej.: Inglés | Intermedio" />
        </Bloque>
      ) : null}

      {config.certificaciones !== "OCULTO" ? (
        <Bloque titulo="Certificaciones">
          <Campo control={control} name="bloques.certificaciones" etiqueta="Certificaciones" requerido={config.certificaciones === "OBLIGATORIO"} textarea ayuda="Una por línea: Nombre | Institución | Año." />
        </Bloque>
      ) : null}

      {config.referencias !== "OCULTO" ? (
        <Bloque titulo="Referencias">
          <Campo control={control} name="bloques.referencias" etiqueta="Referencias" requerido={config.referencias === "OBLIGATORIO"} textarea ayuda="Una por línea: Nombre | Relación | Teléfono." />
        </Bloque>
      ) : null}
    </>
  );
}
