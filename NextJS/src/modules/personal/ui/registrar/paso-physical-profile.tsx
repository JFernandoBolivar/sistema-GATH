"use client";

/**
 * Paso 6 del wizard de registro: Vestimenta (paridad con
 * `form-physical_profile.tsx` del legado). Las tallas se cargan por tipo de
 * prenda (Camisa, Pantalón, Zapato, Chaqueta) con el filtro
 * `tipo_prenda_id` del backend.
 */
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import useSWR from "swr";

import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import type { CatalogosExpedienteDTO } from "../../application/dtos/empleado-dto";
import { getCatalogoDependienteAction } from "../../infrastructure/actions/registro-actions";
import { pasoPhysicalProfileSchema, type PasoPhysicalProfileType } from "../schema/schema-registro-pasos";
import { useErroresDelPaso, type ErroresServidor } from "./errores-registro";
import { AccionesPaso, type AccionesBorradorPaso } from "./acciones-paso";
import { useAutoguardadoPaso } from "./use-autoguardado-paso";

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function groupByRegion(tallasList: CatalogosExpedienteDTO["tallas"]) {
  return tallasList.reduce(
    (acc, item) => {
      const region = item.regionCodigo || item.regionDescripcion || "General";
      if (!acc[region]) acc[region] = [];
      acc[region].push(item);
      return acc;
    },
    {} as Record<string, CatalogosExpedienteDTO["tallas"]>,
  );
}

function useTallasPorPrenda(catalogos: CatalogosExpedienteDTO | null, prenda: string) {
  const tipo = catalogos?.tiposPrenda.find((t) => normalizar(t.nombre).startsWith(prenda));
  const { data, isLoading } = useSWR(tipo ? ["tallas", tipo.id] : null, () =>
    getCatalogoDependienteAction("tallas", tipo!.id),
  );
  return { tallas: data ?? [], isLoading: !catalogos || isLoading };
}

function CampoTalla({
  control,
  name,
  label,
  tallas,
  isLoading,
  requerido = false,
  className,
}: {
  control: ReturnType<typeof useForm<PasoPhysicalProfileType>>["control"];
  name: FieldPath<PasoPhysicalProfileType>;
  label: string;
  tallas: CatalogosExpedienteDTO["tallas"];
  isLoading: boolean;
  requerido?: boolean;
  className?: string;
}) {
  const grouped = groupByRegion(tallas);
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={`min-w-0 ${className ?? ""}`}>
          <FormLabel>
            {label}
            {requerido ? " *" : ""}
          </FormLabel>
          <Select onValueChange={(v) => field.onChange(Number(v))} value={field.value ? field.value.toString() : ""}>
            <FormControl>
              <SelectTrigger className="w-full truncate">
                <SelectValue placeholder={isLoading ? "Cargando..." : "Seleccione una talla"} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {Object.entries(grouped).map(([region, items]) => (
                <SelectGroup key={region}>
                  <SelectLabel className="text-xs font-bold text-muted-foreground">{region}</SelectLabel>
                  {items.map((t) => (
                    <SelectItem key={t.id} value={t.id.toString()}>
                      {t.nombre}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function PasoPhysicalProfile({
  defaultValues,
  onSubmit,
  catalogos,
  erroresServidor,
  acciones,
}: {
  defaultValues: PasoPhysicalProfileType;
  onSubmit: (values: PasoPhysicalProfileType) => void;
  catalogos: CatalogosExpedienteDTO | null;
  erroresServidor?: ErroresServidor | null;
  acciones?: AccionesBorradorPaso;
}) {
  const form = useForm<PasoPhysicalProfileType>({
    resolver: zodResolver(pasoPhysicalProfileSchema),
    defaultValues,
  });
  useErroresDelPaso(form, erroresServidor, 5);
  useAutoguardadoPaso(form, acciones?.onCambio);
  const camisas = useTallasPorPrenda(catalogos, "camisa");
  const pantalones = useTallasPorPrenda(catalogos, "pantalon");
  const zapatos = useTallasPorPrenda(catalogos, "zapato");
  const chaquetas = useTallasPorPrenda(catalogos, "chaqueta");

  return (
    <Card className="flex flex-col gap-3">
      <CardHeader>
        <CardTitle>Vestimenta</CardTitle>
      </CardHeader>
      <CardContent>
        <CardAction className="text-gray-600">Paso 6: Datos De Vestimenta</CardAction>
        <Form {...form}>
          <form className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
            <CampoTalla control={form.control} name="perfil_fisico.tallaCamisa" label="Talla De Camisa" requerido {...camisas} />
            <CampoTalla control={form.control} name="perfil_fisico.tallaPantalon" label="Talla De Pantalón" requerido {...pantalones} />
            <CampoTalla
              control={form.control}
              name="perfil_fisico.tallaZapatos"
              label="Talla De Zapatos"
              requerido
              {...zapatos}
            />
            <CampoTalla control={form.control} name="perfil_fisico.tallaChaqueta" label="Talla De Chaqueta" {...chaquetas} />
            <AccionesPaso
              className="sm:col-span-2"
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
