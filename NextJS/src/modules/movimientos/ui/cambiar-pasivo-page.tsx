"use client";

import { useState, useTransition, useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import { CONDICION_PASIVO } from "@/shared/domain/catalogos";
import { Card, CardContent } from "@/shared/ui/components/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Loading } from "@/shared/ui/components/loading";
import { aplicarErroresServidor } from "@/shared/ui/forms/aplicar-errores-servidor";
import { EmployeeSearchForm } from "@/shared/components/employee-search-form";
import { EmployeeInfoBanner } from "@/shared/components/employee-info-banner";

import { getEmpleadoPorCedulaAction } from "@/shared/infrastructure/actions/employee-actions";
import type { EmpleadoDTO } from "@/shared/types/employee-dto";
import {
  getTiposNominaAction,
  procesarEgresoAction,
} from "@/modules/pasivos/infrastructure/actions/pasivos-actions";
import { getEstatusAction } from "@/modules/cargos/infrastructure/actions/cargos-actions";
import { MotivoSelect } from "@/modules/cargos/ui/components/motivo-select";
import type { CatalogoPasivo } from "@/modules/pasivos/domain/entities/catalogo-pasivo";
import type { CatalogoCargoItemDTO } from "@/modules/cargos/application/dtos/cargo-dto";
import {
  schemaPasivoUI,
  type SchemaPasivoUIType,
} from "./schema/schema-cambiar-pasivo";

const ESTATUS_PERMITIDOS_EGRESOS = ["PASIVO", "EGRESADO"];

export function CambiarPasivoPage() {
  const [isPending, startTransition] = useTransition();

  // Catalogs
  const [nominaPasivo, setNominaPasivo] = useState<CatalogoPasivo[]>([]);
  const [statusEmployee, setStatusEmployee] = useState<CatalogoCargoItemDTO[]>([]);
  const [isLoadingNominaPasivo, setIsLoadingNominaPasivo] = useState(true);
  const [isLoadingStatusEmployee, setIsLoadingStatusEmployee] = useState(true);

  // Employee state
  const [employee, setEmployee] = useState<EmpleadoDTO | null>(null);
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [employeeError, setEmployeeError] = useState<string | null>(null);

  const form = useForm<SchemaPasivoUIType>({
    resolver: zodResolver(schemaPasivoUI),
    defaultValues: {
      estatus_id: 0,
      motivo: 0,
      tiponominaid: 0,
      liberar_activos: false,
      fecha_egreso: "",
    },
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [nominas, allStatuses] = await Promise.all([
          getTiposNominaAction(true),
          getEstatusAction(),
        ]);
        if (!active) return;
        const nominasPasivoFiltradas = nominas.filter((n) => {
          const upper = n.nombre.toUpperCase();
          return upper.includes("JUBILAD") || upper.includes("PENSIONAD");
        });
        setNominaPasivo(nominasPasivoFiltradas.length > 0 ? nominasPasivoFiltradas : nominas);

        const filteredStatuses = allStatuses.filter((s) =>
          ESTATUS_PERMITIDOS_EGRESOS.includes(s.nombre.toUpperCase()),
        );
        setStatusEmployee(
          filteredStatuses.length > 0
            ? filteredStatuses
            : [
                { id: 1, nombre: "PASIVO" },
                { id: 2, nombre: "EGRESADO" },
              ],
        );

      } catch {
        // Silencioso
      } finally {
        if (active) {
          setIsLoadingNominaPasivo(false);
          setIsLoadingStatusEmployee(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSearchEmployee = async (cedula: string) => {
    const term = cedula.trim();
    if (!term) return;
    setIsLoadingSearch(true);
    setHasSearched(true);
    setEmployeeError(null);
    try {
      const res = await getEmpleadoPorCedulaAction(term);
      if (res && "cedula" in res) {
        setEmployee(res);
        form.reset({
          estatus_id: 0,
          motivo: 0,
          tiponominaid: 0,
          liberar_activos: false,
      fecha_egreso: "",
        });
      } else {
        setEmployee(null);
        const err = res && "error" in res ? res.error : "Trabajador no encontrado";
        setEmployeeError(err);
      }
    } catch {
      setEmployee(null);
      setEmployeeError("Error al consultar el trabajador");
    } finally {
      setIsLoadingSearch(false);
    }
  };

  const clearEmployee = () => {
    setEmployee(null);
    setHasSearched(false);
    setEmployeeError(null);
    form.reset({
      estatus_id: 0,
      motivo: 0,
      tiponominaid: 0,
      liberar_activos: false,
      fecha_egreso: "",
    });
  };

  const estatusId = useWatch({
    control: form.control,
    name: "estatus_id",
  });

  const selectedStatusItem = statusEmployee.find((v) => v.id === estatusId);
  const validatePeace = selectedStatusItem?.nombre.toUpperCase() === CONDICION_PASIVO;

  const onSubmit = (data: SchemaPasivoUIType) => {
    startTransition(async () => {
      if (!employee?.cedula) return;

      if (validatePeace && (!data.tiponominaid || data.tiponominaid <= 0)) {
        toast.error("Es obligatorio asignar una nÃ³mina para personal PASIVO");
        return;
      }

      const effectiveNominaId = validatePeace
        ? (data.tiponominaid ?? 0)
        : (data.tiponominaid && data.tiponominaid > 0
            ? data.tiponominaid
            : (nominaPasivo[0]?.id ?? 1));

      try {
        const response = await procesarEgresoAction({
          cedula: employee.cedula,
          motivoMovimientoId: data.motivo,
          tipoNominaId: effectiveNominaId,
          liberarActivos: validatePeace ? (data.liberar_activos ?? false) : true,
          fechaEgreso: data.fecha_egreso || undefined,
        });

        if (response && "error" in response) {
          const sinUbicar = aplicarErroresServidor(form, response.errores, {
            motivo_movimiento_id: "motivo",
            tipo_nomina_id: "tiponominaid",
          });
          toast.error(response.errores && sinUbicar.length === 0 ? "Revise los campos marcados en rojo." : response.error);
        } else {
          toast.success("GestiÃ³n realizada exitosamente");
          form.reset();
          clearEmployee();
        }
      } catch (err: unknown) {
        toast.error(
          err instanceof Error ? err.message : "Error al procesar el movimiento",
        );
      }
    });
  };

  return (
    <>
      {isPending ? (
        <Loading promiseMessage="Ejecutando Cambio..." />
      ) : (
        <Card className="bg-card">
          <CardContent className="gap-5 flex flex-col p-6">
            <EmployeeSearchForm
              onSearch={handleSearchEmployee}
              titulo="Trabajador a egresar"
              ayuda="Escriba la cédula del trabajador que pasará a personal pasivo."
              cargando={isLoadingSearch}
              error={employeeError}
            />

            <EmployeeInfoBanner
              employee={
                employee
                  ? {
                      nombres: employee.nombres,
                      apellidos: employee.apellidos,
                      cedulaidentidad: employee.cedula,
                      cedula: employee.cedula,
                    }
                  : null
              }
              hasSearched={hasSearched}
              isLoading={isLoadingSearch}
              onCambiar={clearEmployee}
              errorMessage={employeeError ?? undefined}
            />

            {employee && (
              <div>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="estatus_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Egresado/Pasivo</FormLabel>
                          <Select
                            onValueChange={(values) => {
                              field.onChange(Number.parseInt(values));
                              form.setValue("motivo", 0);
                            }}
                            value={field.value && field.value > 0 ? `${field.value}` : ""}
                          >
                            <FormControl>
                              <SelectTrigger className="w-full truncate">
                                <SelectValue
                                  placeholder={
                                    isLoadingStatusEmployee
                                      ? "Cargando Listado"
                                      : "Seleccione Un Item"
                                  }
                                />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {statusEmployee.map((status, i) => (
                                <SelectItem key={i} value={`${status.id}`}>
                                  {status.nombre}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {validatePeace && (
                      <>
                        <FormField
                          control={form.control}
                          name="tiponominaid"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Listado De Nominas De Jubilados</FormLabel>
                              <Select
                                onValueChange={(values) => {
                                  field.onChange(Number.parseInt(values));
                                }}
                                value={field.value && field.value > 0 ? `${field.value}` : ""}
                              >
                                <FormControl>
                                  <SelectTrigger className="w-full truncate">
                                    <SelectValue
                                      placeholder={
                                        isLoadingNominaPasivo
                                          ? "Cargando Nominas"
                                          : "Seleccione Una Nomina"
                                      }
                                    />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {nominaPasivo.map((nomina, i) => (
                                    <SelectItem key={i} value={`${nomina.id}`}>
                                      {nomina.nombre}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <div className="flex flex-row gap-2 justify-end items-center">
                          <Label>Desea Liberar El Cargo Activo</Label>
                          <Switch
                            checked={form.watch("liberar_activos")}
                            onCheckedChange={(checked) => {
                              form.setValue("liberar_activos", checked);
                            }}
                          />
                        </div>
                      </>
                    )}

                    <FormField
                      control={form.control}
                      name="motivo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Motivo De Egreso/Pasivo</FormLabel>
                          <FormControl>
                            <MotivoSelect
                              operacion={validatePeace ? "pase_a_pasivo" : "egreso_activo"}
                              value={field.value}
                              onChange={field.onChange}
                              aria-invalid={Boolean(form.formState.errors.motivo)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {validatePeace ? (
                      <FormField
                        control={form.control}
                        name="fecha_egreso"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Fecha Real De Egreso</FormLabel>
                            <FormControl>
                              <Input type="date" max={new Date().toISOString().slice(0, 10)} {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ) : null}

                    <Button className="w-full mt-2" disabled={isPending}>
                      {isPending ? "Cargando..." : "Ejecutar Cambio"}
                    </Button>
                  </form>
                </Form>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}

export default CambiarPasivoPage;
