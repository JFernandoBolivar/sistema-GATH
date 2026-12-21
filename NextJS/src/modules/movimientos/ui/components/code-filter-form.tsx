"use client";

import { Input } from "@/shared/ui/components/input";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { Eraser, Search } from "lucide-react";

import type { SchemaFilterFormType } from "@/modules/cargos/ui/schema/schema-asignar-cargo";

interface ItemData {
  id: number;
  nombre?: string;
  codigo?: string;
  Codigo?: string;
  dependencia?: string;
  direccion_general?: string;
  direccion_linea?: string;
  coordinacion?: string;
  nomina?: string;
}

interface CodeFilterFormProps {
  form: UseFormReturn<SchemaFilterFormType>;
  dependencyData?: ItemData[];
  directionGeneralData?: ItemData[];
  directionLineData?: ItemData[];
  coordinationData?: ItemData[];
  nominaData?: ItemData[];
  isLoadingDependency?: boolean;
  isLoadingDirectionGeneral?: boolean;
  isLoadingDirectionLine?: boolean;
  isLoadingCoordination?: boolean;
  isLoadingNomina?: boolean;
  onSearch: (values: SchemaFilterFormType) => void;
  onClean: () => void;
}

export function CodeFilterForm({
  form,
  dependencyData,
  directionGeneralData,
  directionLineData,
  coordinationData,
  nominaData,
  isLoadingDependency,
  isLoadingDirectionGeneral,
  isLoadingDirectionLine,
  isLoadingCoordination,
  isLoadingNomina,
  onSearch,
  onClean,
}: CodeFilterFormProps) {
  const watchedDependencia = useWatch({ control: form.control, name: "dependencia_id" });
  const watchedDireccionGeneral = useWatch({ control: form.control, name: "direccion_general_id" });
  const watchedDireccionLinea = useWatch({ control: form.control, name: "direccion_linea_id" });

  const sinNivel = !watchedDependencia || watchedDependencia === 0;
  const sinDireccion = !watchedDireccionGeneral || watchedDireccionGeneral === 0;
  const sinLinea = !watchedDireccionLinea || watchedDireccionLinea === 0;
  const sinNiveles = !isLoadingDependency && !dependencyData?.length;
  const sinDirecciones = !isLoadingDirectionGeneral && !directionGeneralData?.length;
  const sinDivisiones = !isLoadingDirectionLine && !directionLineData?.length;
  const sinCoordinaciones = !isLoadingCoordination && !coordinationData?.length;
  const claseSelect =
    "w-full truncate disabled:opacity-100 disabled:bg-muted/40 disabled:text-muted-foreground disabled:border-border/70";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSearch)}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 w-full mb-2">
          <FormField
            control={form.control}
            name="codigo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Buscar Código</FormLabel>
                <FormControl>
                  <Input placeholder="buscar código..." {...field} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="tipo_nomina"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo de Nómina</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(Number(v))}
                  value={field.value?.toString() ?? ""}
                  disabled={isLoadingNomina}
                >
                  <FormControl>
                    <SelectTrigger className={claseSelect}>
                      <SelectValue
                        placeholder={
                          isLoadingNomina ? "Cargando Nominas" : "Seleccione un Tipo de Nómina"
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="0">Ninguno</SelectItem>
                    {nominaData?.map((n) => (
                      <SelectItem key={n.id} value={n.id.toString()}>
                        {n.nomina || n.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="dependencia_id"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Nivel</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(Number(v))}
                  value={field.value && field.value > 0 ? field.value.toString() : ""}
                  disabled={isLoadingDependency || sinNiveles}
                >
                  <FormControl>
                    <SelectTrigger className={claseSelect}>
                      <SelectValue
                        placeholder={
                          isLoadingDependency
                            ? "Cargando Niveles"
                            : sinNiveles
                              ? "No hay niveles disponibles"
                              : "Seleccione un Nivel"
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {dependencyData?.map((d) => (
                      <SelectItem key={d.id} value={d.id.toString()}>
                        {d.dependencia || d.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="direccion_general_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Dirección / Gerencia / Oficina</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(Number(v))}
                  value={field.value && field.value > 0 ? field.value.toString() : ""}
                  disabled={sinNivel || isLoadingDirectionGeneral || sinDirecciones}
                >
                  <FormControl>
                    <SelectTrigger className={claseSelect}>
                      <SelectValue
                        placeholder={
                          sinNivel
                            ? "Seleccione primero un Nivel"
                            : isLoadingDirectionGeneral
                              ? "Cargando Direcciones"
                              : sinDirecciones
                                ? "Sin direcciones para este Nivel"
                                : "Seleccione una Dirección"
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {directionGeneralData?.map((d) => (
                      <SelectItem key={d.id} value={d.id.toString()}>
                        {d.Codigo || d.codigo ? `${d.Codigo || d.codigo}-` : ""}
                        {d.direccion_general || d.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="direccion_linea_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>División / Coordinación</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(Number(v))}
                  value={field.value && field.value > 0 ? field.value.toString() : ""}
                  disabled={sinDireccion || isLoadingDirectionLine || sinDivisiones}
                >
                  <FormControl>
                    <SelectTrigger className={claseSelect}>
                      <SelectValue
                        placeholder={
                          sinDireccion
                            ? "Seleccione primero Dirección / Gerencia / Oficina"
                            : isLoadingDirectionLine
                              ? "Cargando División / Coordinación"
                              : sinDivisiones
                                ? "Sin divisiones para esta Dirección"
                                : "Seleccione una División / Coordinación"
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {directionLineData?.map((d) => (
                      <SelectItem key={d.id} value={d.id.toString()}>
                        {d.Codigo || d.codigo ? `${d.Codigo || d.codigo}-` : ""}
                        {d.direccion_linea || d.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="coordinacion_id"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Coordinación</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(Number(v))}
                  value={field.value && field.value > 0 ? field.value.toString() : ""}
                  disabled={sinLinea || isLoadingCoordination || sinCoordinaciones}
                >
                  <FormControl>
                    <SelectTrigger className={claseSelect}>
                      <SelectValue
                        placeholder={
                          sinLinea
                            ? "Seleccione primero División / Coordinación"
                            : isLoadingCoordination
                              ? "Cargando Coordinaciones"
                              : sinCoordinaciones
                                ? "Sin coordinaciones para esta División"
                                : "Seleccione una Coordinación"
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {coordinationData?.map((d) => (
                      <SelectItem key={d.id} value={d.id.toString()}>
                        {d.Codigo || d.codigo ? `${d.Codigo || d.codigo}-` : ""}
                        {d.coordinacion || d.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex gap-2 mb-2">
          <Button type="submit" className="cursor-pointer flex-1">
            <Search className="mr-2" size={16} /> Buscar Cargos
          </Button>
          <Button type="button" variant="outline" onClick={onClean} className="cursor-pointer">
            <Eraser className="mr-2" size={16} /> Limpiar
          </Button>
        </div>
      </form>
    </Form>
  );
}

export default CodeFilterForm;
