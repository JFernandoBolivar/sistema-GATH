"use client";

/**
 * Paso 2 del wizard de registro: Formación Académica (paridad con
 * `form-academic_training.tsx` del legado). Cascada Nivel Académico ->
 * Carrera -> Mención con los filtros del backend.
 *
 * Cada formación es una tarjeta con una grilla responsive (1 columna en
 * teléfono, 2 desde tablet): los selectores ocupan el ancho de su columna y el
 * campo «Otra…» aparece debajo de su selector, sin anchos fijos.
 */
import { useFieldArray, useForm, useFormContext, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Cross, Trash, X } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Combobox } from "@/shared/ui/components/combobox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/components/form";
import { Label } from "@/shared/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/components/select";

import type { CatalogosExpedienteDTO } from "../../application/dtos/empleado-dto";
import { pasoAcademySchema, type PasoAcademyType } from "../schema/schema-registro-pasos";
import { useCatalogoDependiente } from "../use-catalogo-dependiente";
import { ID_OTRA, OPCION_OTRA, esNivelNoPosee } from "../catalogo-otra";
import { CampoNuevoNombre } from "./campo-nuevo-nombre";
import { useErroresDelPaso, type ErroresServidor } from "./errores-registro";
import { AccionesPaso, type AccionesBorradorPaso } from "./acciones-paso";
import { useAutoguardadoPaso } from "./use-autoguardado-paso";

const filaVacia = {
  nivel_Academico_id: 0,
  carrera_id: undefined,
  mencion_id: undefined,
  institucion_id: undefined,
};

function AcademicRow({
  index,
  remove,
  catalogos,
  isLoadingCatalogos,
}: {
  index: number;
  remove: (index: number) => void;
  catalogos: CatalogosExpedienteDTO | null;
  isLoadingCatalogos: boolean;
}) {
  const { control, setValue } = useFormContext<PasoAcademyType>();
  const watchedCarreraId = useWatch({ control, name: `formacion_academica.${index}.carrera_id` });
  const hasCarrera = watchedCarreraId != null && watchedCarreraId > 0;

  const watchedNivelId = useWatch({ control, name: `formacion_academica.${index}.nivel_Academico_id` });
  const watchedMencionId = useWatch({ control, name: `formacion_academica.${index}.mencion_id` });
  const watchedInstitucionId = useWatch({ control, name: `formacion_academica.${index}.institucion_id` });
  const nivel = catalogos?.nivelesAcademicos.find((n) => n.id === watchedNivelId);
  const permiteOtraCarrera = !!watchedNivelId && watchedNivelId > 0 && !esNivelNoPosee(nivel?.nombre);
  const { opciones: carreras, isLoading: isLoadingCarrera } = useCatalogoDependiente("carreras", watchedNivelId);
  const { opciones: menciones, isLoading: isLoadingMencion } = useCatalogoDependiente(
    "menciones",
    hasCarrera ? watchedCarreraId : null,
  );

  return (
    <div className="flex flex-col gap-4 rounded-lg border p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">Formación {index + 1}</span>
        <Button
          type="button"
          variant="destructive"
          size="icon"
          className={`${index === 0 ? "invisible" : ""} size-8 cursor-pointer`}
          onClick={() => remove(index)}
          aria-label={`Quitar formación académica ${index + 1}`}
        >
          <X />
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormField
          control={control}
          name={`formacion_academica.${index}.nivel_Academico_id`}
          render={({ field }) => (
            <FormItem className="min-w-0">
              <FormLabel>Nivel Académico *</FormLabel>
              <Select
                onValueChange={(v) => {
                  field.onChange(Number.parseInt(v));
                  setValue(`formacion_academica.${index}.carrera_id`, undefined);
                  setValue(`formacion_academica.${index}.mencion_id`, undefined);
                }}
                value={field.value ? field.value.toString() : ""}
              >
                <FormControl>
                  <SelectTrigger className="w-full truncate">
                    <SelectValue placeholder={isLoadingCatalogos ? "Cargando..." : "Seleccione"} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {(catalogos?.nivelesAcademicos ?? []).map((nivel) => (
                    <SelectItem key={nivel.id} value={`${nivel.id}`}>
                      {nivel.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <FormField
            control={control}
            name={`formacion_academica.${index}.carrera_id`}
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel>Carrera (Opcional)</FormLabel>
                <FormControl>
                  <Combobox
                    options={[
                      ...carreras.map((c) => ({ value: `${c.id}`, label: c.nombre })),
                      ...(permiteOtraCarrera ? [OPCION_OTRA] : []),
                    ]}
                    value={field.value?.toString() ?? ""}
                    onChange={(v) => {
                      field.onChange(Number(v));
                      setValue(`formacion_academica.${index}.mencion_id`, undefined);
                      if (Number(v) !== ID_OTRA) setValue(`formacion_academica.${index}.nueva_carrera_nombre`, "");
                    }}
                    placeholder={isLoadingCarrera ? "Cargando..." : "Seleccione"}
                    searchPlaceholder="Buscar carrera..."
                    disabled={isLoadingCarrera}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <CampoNuevoNombre
            control={control}
            name={`formacion_academica.${index}.nueva_carrera_nombre`}
            visible={watchedCarreraId === ID_OTRA}
            placeholder="Nueva carrera..."
            descripcion="Se asociará al nivel académico seleccionado."
            sinEtiqueta
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <FormField
            control={control}
            name={`formacion_academica.${index}.mencion_id`}
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel>Mención (Opcional)</FormLabel>
                <FormControl>
                  <Combobox
                    options={[
                      ...menciones.map((m) => ({ value: `${m.id}`, label: m.nombre })),
                      ...(hasCarrera ? [OPCION_OTRA] : []),
                    ]}
                    value={field.value?.toString() ?? ""}
                    onChange={(v) => {
                      field.onChange(Number.parseInt(v));
                      if (Number(v) !== ID_OTRA) setValue(`formacion_academica.${index}.nueva_mencion_nombre`, "");
                    }}
                    placeholder={isLoadingMencion ? "Cargando..." : "Seleccione"}
                    searchPlaceholder="Buscar mención..."
                    disabled={isLoadingMencion}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <CampoNuevoNombre
            control={control}
            name={`formacion_academica.${index}.nueva_mencion_nombre`}
            visible={watchedMencionId === ID_OTRA}
            placeholder="Nueva mención..."
            sinEtiqueta
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <FormField
            control={control}
            name={`formacion_academica.${index}.institucion_id`}
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel>
                  Institución {hasCarrera ? <span className="text-red-500">*</span> : "(Opcional)"}
                </FormLabel>
                <FormControl>
                  <Combobox
                    options={[
                      ...(catalogos?.instituciones ?? []).map((i) => ({ value: i.id.toString(), label: i.nombre })),
                      OPCION_OTRA,
                    ]}
                    value={field.value?.toString() ?? ""}
                    onChange={(v) => {
                      field.onChange(Number(v));
                      if (Number(v) !== ID_OTRA) setValue(`formacion_academica.${index}.nueva_institucion_nombre`, "");
                    }}
                    placeholder={isLoadingCatalogos ? "Cargando..." : "Seleccione"}
                    searchPlaceholder="Buscar institución..."
                    disabled={isLoadingCatalogos}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <CampoNuevoNombre
            control={control}
            name={`formacion_academica.${index}.nueva_institucion_nombre`}
            visible={watchedInstitucionId === ID_OTRA}
            placeholder="Nueva institución..."
            sinEtiqueta
          />
        </div>
      </div>
    </div>
  );
}

export function PasoAcademic({
  defaultValues,
  onSubmit,
  catalogos,
  isLoadingCatalogos,
  erroresServidor,
  acciones,
}: {
  defaultValues: PasoAcademyType;
  onSubmit: (values: PasoAcademyType) => void;
  catalogos: CatalogosExpedienteDTO | null;
  isLoadingCatalogos: boolean;
  erroresServidor?: ErroresServidor | null;
  acciones?: AccionesBorradorPaso;
}) {
  const form = useForm<PasoAcademyType>({
    resolver: zodResolver(pasoAcademySchema),
    defaultValues,
    mode: "onChange",
  });
  useErroresDelPaso(form, erroresServidor, 1);
  useAutoguardadoPaso(form, acciones?.onCambio);
  const { fields, append, remove } = useFieldArray({ name: "formacion_academica", control: form.control });
  const isError = Object.keys(form.formState.errors).length === 0;

  return (
    <Card className="flex flex-col gap-3">
      <CardHeader>
        <CardTitle>Formacion Academica</CardTitle>
      </CardHeader>

      <CardContent>
        <CardAction className="text-gray-600">Paso 2: Información Academica</CardAction>
      </CardContent>

      <CardContent className="">
        <Form {...form}>
          <form className="flex flex-col gap-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="flex items-center justify-end gap-2">
              <div className="flex flex-col items-center justify-center">
                <Label htmlFor="clean">Limpiar</Label>
                <Button
                  id="clean"
                  variant={"destructive"}
                  type="button"
                  className="cursor-pointer"
                  onClick={() => form.reset({ formacion_academica: [{ ...filaVacia }] })}
                >
                  <Trash />
                </Button>
              </div>
              {isError && (
                <div className="flex flex-col items-center justify-center">
                  <Label htmlFor="add">Agregar</Label>
                  <Button id="add" variant={"default"} type="button" className="cursor-pointer" onClick={() => append({ ...filaVacia })}>
                    <Cross />
                  </Button>
                </div>
              )}
            </div>
            <div className="flex w-full flex-col gap-4">
              <h1 className="text-gray-600">Opcional si no posee formación académica</h1>
              {fields.map((field, index) => (
                <AcademicRow
                  key={field.id}
                  index={index}
                  remove={remove}
                  catalogos={catalogos}
                  isLoadingCatalogos={isLoadingCatalogos}
                />
              ))}
            </div>
            {!isError && (
              <Badge
                className="animate-pulse text-lg font-bold text-white w-full flex justify-center items-center text-center h-auto py-2 whitespace-normal"
                variant={"destructive"}
              >
                Por favor, corrija los campos marcados o complete la información pendiente antes de agregar una nueva
                formación academica.
              </Badge>
            )}
            <AccionesPaso
              onAtras={acciones?.onAtras ? () => acciones.onAtras?.(form.getValues()) : undefined}
              onGuardar={acciones?.onGuardar ? () => acciones.onGuardar?.(form.getValues()) : undefined}
              onCancelar={acciones?.onCancelar ? () => acciones.onCancelar?.(form.getValues()) : undefined}
              esUltimo={acciones?.esUltimo}
              guardando={acciones?.guardando}
                puedeGuardar={acciones?.hayCambios}
              guardadoEn={acciones?.guardadoEn}
              errorGuardado={acciones?.errorGuardado}
            />
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
