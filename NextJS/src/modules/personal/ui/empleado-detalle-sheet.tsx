"use client";

/**
 * Vista de detalle del expediente completo de un empleado con fidelidad exacta
 * a `dashboard/gestion-trabajadores/components/employees/tableEmployees/detail-info.tsx`
 * del legado.
 *
 * Contiene:
 * 1. Foto de perfil + nombre completo + botón modular `Actualizar Información Basica`.
 * 2. Detalles del Cargo (13 campos: Código, Cargo, Cargo Específico, Tipo Nómina, Nivel,
 *    Dirección General, División/Coordinación, Coordinación, Grado, Estatus, Organismo Adscrito,
 *    Tipo Procedencia, Cargo Cubierto por Encargaduría).
 * 3. Antecedentes (tabla APN + total en años/meses/días + botón de actualización/creación).
 * 4. Contratos (tabla con historial completo + botón de actualización/creación).
 * 5. Datos de Vivienda (House + botón Actualizar).
 * 6. Formaciones Académicas (GraduationCap + botón Actualizar).
 * 7. Formación Complementaria (tabla con horas, fechas, institución + botón Actualizar).
 * 7b. Idiomas (F-8; tabla con nivel + botón según `personal.editar_educacion`). El RIF va en «Datos Personales».
 * 8. Contacto de Emergencia (mejora documentada en el Sheet).
 * 8b. Grupo Familiar (¿Tiene hijos? + botón Actualizar).
 * 9. Información de Vestimenta (Shirt + botón Actualizar).
 * 10. Información de Salud (Ambulance + Tipo de sangre + tablas categorizadas de patologías, discapacidades, alergias).
 */
import { useState } from "react";
import { ESTATUS_ACTIVO } from "@/shared/domain/catalogos";
import { camposViviendaVisibles } from "@/shared/domain/vivienda-ubicacion";
import {
  Ambulance,
  ContactRound,
  FileDown,
  GraduationCap,
  IdCard,
  Languages,
  House,
  Loader2,
  PhoneCall,
  Shirt,
  Users,
} from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";

import { ScrollArea } from "@/shared/ui/components/scroll-area";
import { Separator } from "@/shared/ui/components/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/shared/ui/components/sheet";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import type { CatalogosExpedienteDTO, EmpleadoDTO } from "../application/dtos/empleado-dto";
import FormAcademicTrainingUpdateDialog from "./dialogs/form-academic-training-update-dialog";
import FormBackgroundUpdateDialog from "./dialogs/form-background-update-dialog";
import FormBasicUpdateDialog from "./dialogs/form-basic-update-dialog";
import FormContratoUpdateDialog from "./dialogs/form-contrato-update-dialog";
import FormDwellingUpdateDialog from "./dialogs/form-dwelling-update-dialog";
import FormEmergencyContactsUpdateDialog from "./dialogs/form-emergency-contacts-update-dialog";
import FormHealthProfileUpdateDialog from "./dialogs/form-health-profile-update-dialog";
import FormPhysicalProfileUpdateDialog from "./dialogs/form-physical-profile-update-dialog";
import FormIdiomasUpdateDialog from "./dialogs/form-idiomas-update-dialog";
import FormRifUpdateDialog from "./dialogs/form-rif-update-dialog";
import FormTieneHijosUpdateDialog from "./dialogs/form-tiene-hijos-update-dialog";
import FormSupplementaryTrainingUpdateDialog from "./dialogs/form-supplementary-training-update-dialog";
import { SeccionDocumentosTrabajador } from "./components/seccion-documentos-trabajador";
import { SeccionOnboardingTrabajador } from "./components/seccion-onboarding-trabajador";
import type { DetalleExpedienteViewModel } from "./expediente-detalle-view-model";

interface EmpleadoDetalleSheetProps {
  detalle: DetalleExpedienteViewModel | null;
  empleado: EmpleadoDTO | null;
  catalogos: CatalogosExpedienteDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExportarPdf: () => void;
  onGuardado: () => void;
  exportandoPdf: boolean;
  /** RECEPCIONISTA sólo consulta: se ocultan los accesos a edición y exportación */
  puedeExportarPdf: boolean;
  puedeEditar: boolean;
  /** Permiso `personal.editar_educacion`: habilita la edición de los idiomas (junto a la formación). */
  puedeEditarEducacion?: boolean;
  /** Permiso `personal.editar_personales` para el RIF; por defecto el mismo `puedeEditar`. */
  puedeEditarRif?: boolean;
  /** Permiso `personal.corregir_cedula`: la cédula se edita en «Actualizar Información Básica». */
  puedeCorregirCedula?: boolean;
  /** Permiso `personal.editar_nacionalidad`: habilita el select de Nacionalidad del modal. */
  puedeEditarNacionalidad?: boolean;
  onCedulaCorregida?: (cedulaNueva: string) => void;
  /** Cambia con cada carga del expediente; reinicia diálogos con valores frescos. */
  revision?: number;
  /** O40: el alta/edición de vivienda de pasivos permite país distinto de Venezuela. */
  permitirPais?: boolean;
  /** Ficha de un pasivo: oculta grado, cargo cubierto por encargaduría y encargadurías. */
  esPasivo?: boolean;
  /** Permiso `documentos.generar_bajo_demanda`: muestra «Generar documento» y los documentos generados. */
  puedeGenerarDocumentos?: boolean;
  /** Permiso `movimientos.ver`: muestra el historial de movimientos con sus documentos. */
  puedeVerMovimientos?: boolean;
  /** Permiso `postulacion.ver_bandeja`: muestra el onboarding pendiente del trabajador. */
  puedeVerOnboarding?: boolean;
}

const NOMBRE_NIVEL_IDIOMA: Record<string, string> = { BIEN: "Bien", REGULAR: "Regular", POCO: "Poco" };

export default function EmpleadoDetalleSheet({
  detalle,
  empleado,
  catalogos,
  open,
  onOpenChange,
  onExportarPdf,
  onGuardado,
  exportandoPdf,
  puedeExportarPdf,
  puedeEditar,
  puedeEditarEducacion = false,
  puedeEditarRif,
  puedeCorregirCedula = false,
  puedeEditarNacionalidad = false,
  onCedulaCorregida,
  revision = 0,
  permitirPais = false,
  esPasivo = false,
  puedeGenerarDocumentos = false,
  puedeVerMovimientos = false,
  puedeVerOnboarding = false,
}: EmpleadoDetalleSheetProps) {
  const [versionFoto, setVersionFoto] = useState(0);
  if (!detalle || !empleado) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Información Detallada Del Trabajador</SheetTitle>
          </SheetHeader>
          <div className="flex justify-center py-20">
            <Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden="true" />
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  const contratosList =
    empleado.contratos && empleado.contratos.length > 0
      ? empleado.contratos
      : empleado.contratoActual
        ? [empleado.contratoActual]
        : [];

  // El país de la vivienda decide qué bloque mostrar (misma regla que el portal
  // y la revisión de fe de vida).
  const visibilidadVivienda = camposViviendaVisibles(
    detalle.vivienda ? { es_venezuela: detalle.vivienda.paisEsVenezuela } : null,
    Boolean(detalle.vivienda),
  );

  const antecedentesList = detalle.antecedentes;
  const asignacionesList = empleado.asignaciones ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-hidden p-0">
        {/* La clave liga estado y diálogos a la persona (y carga) vigente: jamás se reutilizan los de otra. */}
        <ScrollArea key={`${empleado.cedula}:${revision}`} className="h-full p-3.5 sm:p-6">
          <SheetHeader className="mb-4 px-0 pb-0 pt-2 pr-12 sm:pt-0 sm:pr-16">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <SheetTitle className="text-base sm:text-lg">
                Información Detallada Del Trabajador
              </SheetTitle>
              {puedeExportarPdf && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onExportarPdf}
                  disabled={exportandoPdf}
                  className="mt-1 w-full sm:mt-0 sm:w-auto"
                >
                  {exportandoPdf ? (
                    <Loader2 className="size-4 animate-spin mr-1" />
                  ) : (
                    <FileDown className="size-4 mr-1" />
                  )}
                  Exportar PDF
                </Button>
              )}
            </div>
          </SheetHeader>

          <div className="flex flex-col gap-4">
            {/* 1. Header con Foto de Perfil, Nombre y Diálogo Básico */}
            <div className="mx-auto flex w-full max-w-[200px] sm:max-w-60 flex-col items-center gap-2">
              <div className="h-36 w-36 sm:h-52 sm:w-52 overflow-hidden rounded-md border bg-slate-100 shadow-sm">
                {/* Foto autenticada del mismo origen; `next/image` no reenvía cookies al optimizador. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/v1/personal/${empleado.cedula}/foto/?v=${versionFoto}`}
                  alt={`Foto de ${empleado.nombres} ${empleado.apellidos}`}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = "/bg.png";
                  }}
                />
              </div>
              <h2 className="w-full text-center text-base sm:text-lg font-bold">
                {empleado.nombres} {empleado.apellidos}
              </h2>
              {puedeEditar && (
                <FormBasicUpdateDialog
                  empleado={empleado}
                  catalogos={catalogos}
                  onGuardado={() => {
                    // La foto pudo cambiar: otra URL obliga al navegador a pedirla de nuevo.
                    setVersionFoto((v) => v + 1);
                    onGuardado();
                  }}
                  puedeCorregirCedula={puedeCorregirCedula}
                  puedeEditarNacionalidad={puedeEditarNacionalidad}
                  onCedulaCorregida={onCedulaCorregida}
                  triggerLabel="Actualizar Información Básica"
                  triggerClassName="w-full cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm whitespace-normal h-auto py-2 px-3 text-center leading-snug"
                />
              )}
            </div>

            {/* 1b. Datos personales: RIF (F-8). Los pasivos aún no lo exponen en su detalle. */}
            {!esPasivo && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex flex-row items-center gap-2">
                      Datos Personales <IdCard className="size-5" />
                    </div>
                    {(puedeEditarRif ?? puedeEditar) && (
                      <FormRifUpdateDialog
                        cedula={empleado.cedula}
                        rif={empleado.rif}
                        onGuardado={onGuardado}
                        triggerLabel={empleado.rif ? "Actualizar RIF" : "Agregar RIF"}
                        triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                      />
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 place-content-center gap-y-2 text-sm">
                    <div className="font-medium text-muted-foreground">Cédula:</div>
                    <div>{detalle.cedula}</div>
                    <div className="font-medium text-muted-foreground">RIF:</div>
                    <div data-testid="rif-trabajador">{empleado.rif ?? "No registrado"}</div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 2. Detalles del Cargo (13 campos del legado) */}
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-row items-center gap-3">
                  {asignacionesList.length > 1
                    ? "Detalles De Cargos Asignados"
                    : "Detalles Del Cargo"}{" "}
                  <ContactRound className="size-5" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-64 pr-2">
                  {asignacionesList.length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      Sin cargos asignados registrados
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {asignacionesList.map((asig, i) => (
                        <div key={asig.id || i} className="grid grid-cols-2 gap-y-1.5 text-sm">
                          <div className="font-medium text-muted-foreground">Código:</div>
                          <div className="font-semibold">{asig.codigo || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">Cargo:</div>
                          <div>{asig.denominacionCargo || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">Cargo Específico:</div>
                          <div>{asig.denominacionCargoEspecifico || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">Tipo De Nomina:</div>
                          <div>{asig.tipoNomina || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">Nivel:</div>
                          <div>{asig.dependencia || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">
                            Dirección / Gerencia / Oficina:
                          </div>
                          <div>{asig.direccionGeneral || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">
                            División / Coordinación:
                          </div>
                          <div>{asig.direccionLinea || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">Coordinación:</div>
                          <div>{asig.coordinacion || "N/A"}</div>

                          {!esPasivo && (
                            <>
                              <div className="font-medium text-muted-foreground">Grado:</div>
                              <div>{asig.grado || "N/A"}</div>
                            </>
                          )}

                          <div className="font-medium text-muted-foreground">Estatus:</div>
                          <div>
                            <Badge
                              variant={asig.estatus === ESTATUS_ACTIVO ? "default" : "destructive"}
                            >
                              {asig.estatus || "N/A"}
                            </Badge>
                          </div>

                          <div className="font-medium text-muted-foreground">
                            Organismo Adscrito:
                          </div>
                          <div>{asig.organismoAdscrito || "N/A"}</div>

                          <div className="font-medium text-muted-foreground">Tipo Procedencia:</div>
                          <div>{asig.tipoProcedencia || "N/A"}</div>

                          {!esPasivo && (
                            <>
                              <div className="font-medium text-muted-foreground">
                                Cargo Cubierto por una Encargaduría:
                              </div>
                              <div>
                                <Badge
                                  variant={
                                    asig.cargoCubiertoEncargaduria ? "default" : "destructive"
                                  }
                                >
                                  {asig.cargoCubiertoEncargaduria ? "SÍ" : "NO"}
                                </Badge>
                              </div>
                            </>
                          )}

                          <Separator className="col-span-2 my-2" />
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Encargadurías (no aplica a pasivos) */}
            {!esPasivo && (
              <Card>
                <CardHeader>
                  <CardTitle>Encargadurías</CardTitle>
                </CardHeader>
                <CardContent>
                  {detalle.encargadurias.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin encargadurías registradas</p>
                  ) : (
                    <div className="w-full overflow-x-auto">
                      <Table className="w-full min-w-[500px]">
                        <TableCaption>Lista De Encargadurías Del Trabajador</TableCaption>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[50px]">#</TableHead>
                            <TableHead>Cargo Encargado</TableHead>
                            <TableHead>Titular</TableHead>
                            <TableHead>Fecha Inicio</TableHead>
                            <TableHead>Fecha Fin</TableHead>
                            <TableHead>Estatus</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detalle.encargadurias.map((enc, idx) => (
                            <TableRow key={enc.id || idx}>
                              <TableCell className="font-medium">{idx + 1}</TableCell>
                              <TableCell>{enc.cargoEncargado}</TableCell>
                              <TableCell>{enc.titular}</TableCell>
                              <TableCell>{enc.fechaInicio}</TableCell>
                              <TableCell>{enc.fechaFin}</TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    enc.estatus === ESTATUS_ACTIVO ? "default" : "destructive"
                                  }
                                >
                                  {enc.estatus}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* 3. Antecedentes */}
            {antecedentesList.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div>Antecedentes</div>
                    {puedeEditar && (
                      <FormBackgroundUpdateDialog
                        empleado={empleado}
                        catalogos={catalogos}
                        onGuardado={onGuardado}
                        triggerLabel="Agregar Antecedentes"
                        triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm whitespace-normal h-auto py-2 px-3 text-center leading-snug"
                      />
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="w-full overflow-x-auto">
                    <Table className="w-full min-w-[460px] table-fixed">
                      <TableCaption>Lista De Antecedentes En La APN.</TableCaption>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[120px]">Fecha De ingreso</TableHead>
                          <TableHead className="w-[120px]">Fecha De Egreso</TableHead>
                          <TableHead>Institución/Ente</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {antecedentesList.map((ant, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium">
                              {ant.fechaIngreso || "N/A"}
                            </TableCell>
                            <TableCell>{ant.fechaEgreso || "Presente"}</TableCell>
                            <TableCell className="truncate max-w-[200px]">
                              {ant.organismo || "N/A"}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow>
                          <TableCell colSpan={3} className="text-right font-semibold">
                            {`Antecedentes (ciclos cerrados): ${detalle.apnAntecedentes}`}
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={3} className="text-right font-semibold">
                            {`Tiempo en CONATEL (en curso): ${detalle.apnEnCurso ?? "Sin periodo en curso"}`}
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={3} className="text-right font-bold">
                            {`Total APN: ${detalle.apnTotal}`}
                          </TableCell>
                        </TableRow>
                        {detalle.apnIncompleto ? (
                          <TableRow>
                            <TableCell
                              colSpan={3}
                              className="text-right text-sm font-medium text-danger"
                            >
                              Fecha de ingreso pendiente: el total APN está incompleto.
                            </TableCell>
                          </TableRow>
                        ) : null}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              puedeEditar && (
                <FormBackgroundUpdateDialog
                  empleado={empleado}
                  catalogos={catalogos}
                  onGuardado={onGuardado}
                  triggerLabel="Agregar Antecedentes Y Ingreso Al Organismo (Opcion Solo Valida Para Este Caso)"
                  triggerClassName="w-full cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm whitespace-normal h-auto py-2.5 px-3 text-center leading-snug"
                />
              )
            )}

            {/* 4. Contratos */}
            {contratosList.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div>Contratos</div>
                    {puedeEditar && (
                      <FormContratoUpdateDialog
                        empleado={empleado}
                        catalogos={catalogos}
                        onGuardado={onGuardado}
                        triggerLabel="Agregar Contratos"
                        triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm whitespace-normal h-auto py-2 px-3 text-center leading-snug"
                      />
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="w-full overflow-x-auto">
                    <Table className="w-full min-w-[500px] table-fixed">
                      <TableCaption>Lista De Contratos.</TableCaption>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[120px] truncate">N° Contrato</TableHead>
                          <TableHead className="w-[100px] truncate">Fecha Ingreso</TableHead>
                          <TableHead className="w-[120px] truncate">Fecha Culminación</TableHead>
                          <TableHead className="truncate">Política</TableHead>
                          <TableHead className="w-[100px] truncate">Estatus</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {contratosList.map((c, i) => {
                          const estatus = c.estatusNombre || (c.esFijo ? "FIJO" : "ACTIVO");
                          const politica =
                            c.politicaNombre ??
                            catalogos?.politicas.find((p) => p.id === c.politicaId)?.nombre ??
                            "N/A";
                          return (
                            <TableRow key={c.id || i}>
                              <TableCell className="font-medium">{c.nContrato || "N/A"}</TableCell>
                              <TableCell>{c.fechaIngreso || "N/A"}</TableCell>
                              <TableCell>{c.fechaCulminacion || "—"}</TableCell>
                              <TableCell className="truncate max-w-[150px]">{politica}</TableCell>
                              <TableCell>
                                <Badge variant={estatus === "VENCIDO" ? "destructive" : "default"}>
                                  {estatus}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              puedeEditar && (
                <FormContratoUpdateDialog
                  empleado={empleado}
                  catalogos={catalogos}
                  onGuardado={onGuardado}
                  triggerLabel="Agregar Contratos"
                  triggerClassName="w-full cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm whitespace-normal h-auto py-2 px-3 text-center leading-snug"
                />
              )
            )}

            {/* 5. Datos de Vivienda */}
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex flex-row items-center gap-2">
                    Datos De Vivienda <House className="size-5" />
                  </div>
                  {puedeEditar && (
                    <FormDwellingUpdateDialog
                      empleado={empleado}
                      catalogos={catalogos}
                      onGuardado={onGuardado}
                      permitirPais={permitirPais}
                      triggerLabel="Actualizar"
                      triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                    />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 place-content-center gap-y-2 text-sm">
                  {visibilidadVivienda.mostrarPais ? (
                    <>
                      <div className="font-medium text-muted-foreground">País:</div>
                      <div>{detalle.vivienda?.pais ?? "N/A"}</div>
                    </>
                  ) : null}
                  {visibilidadVivienda.mostrarCiudadRegion ? (
                    <>
                      <div className="font-medium text-muted-foreground">Ciudad o Región:</div>
                      <div>{detalle.vivienda?.ciudadRegion ?? "N/A"}</div>
                    </>
                  ) : null}
                  {visibilidadVivienda.mostrarUbicacionVenezuela ? (
                    <>
                      <div className="font-medium text-muted-foreground">Estado:</div>
                      <div>{detalle.vivienda?.estado ?? "N/A"}</div>
                      <div className="font-medium text-muted-foreground">Municipio:</div>
                      <div>{detalle.vivienda?.municipio ?? "N/A"}</div>
                      <div className="font-medium text-muted-foreground">Parroquia:</div>
                      <div>{detalle.vivienda?.parroquia ?? "N/A"}</div>
                      <div className="font-medium text-muted-foreground">Código Postal:</div>
                      <div>{detalle.vivienda?.codigoPostal ?? "N/A"}</div>
                    </>
                  ) : null}
                  <div className="font-medium text-muted-foreground">Condicion De Vivienda:</div>
                  <div>{detalle.vivienda?.condicion ?? "N/A"}</div>
                  <div className="font-medium text-muted-foreground">Direccion De Habitación:</div>
                  <div>{detalle.vivienda?.direccionExacta ?? "N/A"}</div>
                </div>
              </CardContent>
            </Card>

            {/* 6. Formaciones Académicas */}
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex flex-row items-center gap-2">
                    Formaciones Academicas <GraduationCap className="size-5" />
                  </div>
                  {puedeEditar && (
                    <FormAcademicTrainingUpdateDialog
                      empleado={empleado}
                      catalogos={catalogos}
                      onGuardado={onGuardado}
                      triggerLabel="Actualizar"
                      triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                    />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {detalle.formacionAcademica.length > 0 ? (
                  <div className="w-full overflow-x-auto">
                    <Table className="w-full min-w-[500px] table-fixed">
                      <TableCaption>Lista De Formaciones Academicas.</TableCaption>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nivel Academico</TableHead>
                          <TableHead>Carrera</TableHead>
                          <TableHead>Mención</TableHead>
                          <TableHead>Institución</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detalle.formacionAcademica.map((fa, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium">{fa.nivelAcademico}</TableCell>
                            <TableCell className="truncate max-w-[150px]">{fa.carrera}</TableCell>
                            <TableCell>{fa.mencion}</TableCell>
                            <TableCell className="truncate max-w-[200px]">
                              {fa.institucion}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="py-6 text-center text-muted-foreground text-sm">
                    Sin formación académica registrada
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 7. Formación Complementaria */}
            {detalle.formacionComplementaria.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div>Formación Complementaria</div>
                    {puedeEditar && (
                      <FormSupplementaryTrainingUpdateDialog
                        empleado={empleado}
                        catalogos={catalogos}
                        onGuardado={onGuardado}
                        triggerLabel="Actualizar"
                        triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                      />
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="w-full overflow-x-auto">
                    <Table className="w-full min-w-[600px] table-fixed">
                      <TableCaption>Lista De Formación Complementaria.</TableCaption>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="truncate">Capacitación</TableHead>
                          <TableHead className="w-[120px]">Fecha De Inicio</TableHead>
                          <TableHead className="w-[120px]">Fecha De Fin</TableHead>
                          <TableHead>Institución</TableHead>
                          <TableHead>Procedencia</TableHead>
                          <TableHead>Grupo</TableHead>
                          <TableHead>Horas</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detalle.formacionComplementaria.map((fc, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium truncate max-w-[180px]">
                              {fc.capacitacion}
                            </TableCell>
                            <TableCell>{fc.fechaInicio}</TableCell>
                            <TableCell>{fc.fechaFin}</TableCell>
                            <TableCell className="truncate max-w-[150px]">
                              {fc.institucion}
                            </TableCell>
                            <TableCell>{fc.procedencia}</TableCell>
                            <TableCell>{fc.grupo}</TableCell>
                            <TableCell>{fc.horasCompletadas}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              puedeEditar && (
                <FormSupplementaryTrainingUpdateDialog
                  empleado={empleado}
                  catalogos={catalogos}
                  onGuardado={onGuardado}
                  triggerLabel="Agregar Formación Complementaria (Opción Solo Válida Para Este Caso)"
                  triggerClassName="w-full cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm whitespace-normal h-auto py-2.5 px-3 text-center leading-snug"
                />
              )
            )}

            {/* 7b. Idiomas (F-8): junto a la formación; se editan con el permiso de educación. */}
            {!esPasivo && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex flex-row items-center gap-2">
                      Idiomas <Languages className="size-5" />
                    </div>
                    {puedeEditarEducacion && (
                      <FormIdiomasUpdateDialog
                        cedula={empleado.cedula}
                        idiomas={empleado.idiomas}
                        onGuardado={onGuardado}
                        triggerLabel={(empleado.idiomas ?? []).length === 0 ? "Agregar" : "Actualizar"}
                        triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                      />
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {(empleado.idiomas ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin idiomas registrados.</p>
                  ) : (
                    <div className="w-full overflow-x-auto">
                      <Table className="w-full min-w-[260px]">
                        <TableHeader>
                          <TableRow>
                            <TableHead>Idioma</TableHead>
                            <TableHead>Nivel</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(empleado.idiomas ?? []).map((i) => (
                            <TableRow key={i.id}>
                              <TableCell className="font-medium">{i.nombre}</TableCell>
                              <TableCell>{NOMBRE_NIVEL_IDIOMA[i.nivel] ?? i.nivel}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* 8. Contacto de Emergencia (Mejora funcional preservada) */}
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex flex-row items-center gap-2">
                    Contacto De Emergencia <PhoneCall className="size-5" />
                  </div>
                  {puedeEditar && (
                    <FormEmergencyContactsUpdateDialog
                      empleado={empleado}
                      catalogos={catalogos}
                      onGuardado={onGuardado}
                      triggerLabel={
                        detalle.contactoEmergencia.length === 0 ? "Agregar" : "Actualizar"
                      }
                      triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                    />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {detalle.contactoEmergencia.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Sin contactos de emergencia registrados.
                  </p>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <Table className="w-full min-w-[360px]">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nombre</TableHead>
                          <TableHead>Teléfono</TableHead>
                          <TableHead>Relación</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detalle.contactoEmergencia.map((c, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium">{c.nombreCompleto}</TableCell>
                            <TableCell>{c.telefono}</TableCell>
                            <TableCell>{c.relacion}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 8b. Grupo Familiar: ¿tiene hijos? (dato complementario de la ficha) */}
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex flex-row items-center gap-2">
                    Grupo Familiar <Users className="size-5" />
                  </div>
                  {puedeEditar && (
                    <FormTieneHijosUpdateDialog
                      cedula={empleado.cedula}
                      tieneHijos={empleado.tieneHijos}
                      onGuardado={onGuardado}
                      triggerLabel="Actualizar"
                      triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                    />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 place-content-center gap-y-2 text-sm">
                  <div className="font-medium text-muted-foreground">¿Tiene Hijos?:</div>
                  <div>
                    {empleado.tieneHijos === true
                      ? "Sí"
                      : empleado.tieneHijos === false
                        ? "No"
                        : "Sin dato"}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 9. Información de Vestimenta */}
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex flex-row items-center gap-2">
                    Información De Vestimenta <Shirt className="size-5" />
                  </div>
                  {puedeEditar && (
                    <FormPhysicalProfileUpdateDialog
                      empleado={empleado}
                      catalogos={catalogos}
                      onGuardado={onGuardado}
                      triggerLabel="Actualizar"
                      triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                    />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 place-content-center gap-y-2 text-sm">
                  <div className="font-medium text-muted-foreground">Talla De Camisa:</div>
                  <div>{detalle.fisico?.tallaCamisa ?? "N/A"}</div>
                  <div className="font-medium text-muted-foreground">Talla de Pantalon:</div>
                  <div>{detalle.fisico?.tallaPantalon ?? "N/A"}</div>
                  <div className="font-medium text-muted-foreground">Talla De Calzado:</div>
                  <div>{detalle.fisico?.tallaZapatos ?? "N/A"}</div>
                  <div className="font-medium text-muted-foreground">Talla De Chaqueta:</div>
                  <div>{detalle.fisico?.tallaChaqueta ?? "N/A"}</div>
                </div>
              </CardContent>
            </Card>

            {/* 10. Información de Salud */}
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <div className="flex flex-row items-center gap-2">
                    Información De Salud <Ambulance className="size-5" />
                  </div>
                  {puedeEditar && (
                    <FormHealthProfileUpdateDialog
                      empleado={empleado}
                      catalogos={catalogos}
                      onGuardado={onGuardado}
                      triggerLabel="Actualizar"
                      triggerClassName="w-full sm:w-auto cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm"
                    />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 place-content-center gap-y-3 text-sm">
                  <div className="font-medium text-muted-foreground">Tipo De Sangre:</div>
                  <div className="font-semibold">{detalle.salud?.grupoSanguineo ?? "N/A"}</div>

                  {detalle.salud?.patologiasCronicas &&
                    detalle.salud.patologiasCronicas.length > 0 && (
                      <div className="col-span-1 sm:col-span-2 w-full overflow-x-auto">
                        <Table className="w-full min-w-[320px]">
                          <TableCaption>Lista De Patologias Del Trabajador</TableCaption>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Categoria</TableHead>
                              <TableHead>Patología</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {detalle.salud.patologiasCronicas.map((p, i) => (
                              <TableRow key={i}>
                                <TableCell className="font-medium">{p.categoria}</TableCell>
                                <TableCell>{p.nombre}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}

                  {detalle.salud?.discapacidades && detalle.salud.discapacidades.length > 0 && (
                    <div className="col-span-1 sm:col-span-2 w-full overflow-x-auto">
                      <Table className="w-full min-w-[320px]">
                        <TableCaption>Lista De Discapacidades Del Trabajador</TableCaption>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Categoria</TableHead>
                            <TableHead>Discapacidad</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detalle.salud.discapacidades.map((d, i) => (
                            <TableRow key={i}>
                              <TableCell className="font-medium">{d.categoria}</TableCell>
                              <TableCell>{d.nombre}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {detalle.salud?.alergias && detalle.salud.alergias.length > 0 && (
                    <div className="col-span-1 sm:col-span-2 w-full overflow-x-auto">
                      <Table className="w-full min-w-[320px]">
                        <TableCaption>Lista De Alergias Del Trabajador</TableCaption>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Categoria</TableHead>
                            <TableHead>Alergia</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detalle.salud.alergias.map((a, i) => (
                            <TableRow key={i}>
                              <TableCell className="font-medium">{a.categoria}</TableCell>
                              <TableCell>{a.nombre}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {(puedeGenerarDocumentos || puedeVerMovimientos) && (
              <SeccionDocumentosTrabajador
                cedula={empleado.cedula}
                puedeGenerar={puedeGenerarDocumentos}
                puedeVerMovimientos={puedeVerMovimientos}
              />
            )}

            {puedeVerOnboarding ? <SeccionOnboardingTrabajador cedula={empleado.cedula} /> : null}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
