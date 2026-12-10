"use client";

/**
 * Alta directa de jubilado/pensionado con el MISMO wizard de 7 pasos del alta
 * de trabajador activo (información básica con foto, académico, formación
 * complementaria, antecedentes, salud, perfil físico y vivienda), precedido
 * por el paso de pensión. Reutiliza los componentes del módulo Personal para
 * no duplicar formularios ni validaciones.
 */
import { useCallback, useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { CheckCircle2, Circle } from "lucide-react";

import PageLayout from "@/components/layout/page-layout";
import Loading from "@/shared/ui/components/loading";
import { CampoFecha } from "@/shared/ui/components/campo-fecha";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { cn } from "@/lib/utils";
import { ProgresoPasosPasivo } from "./components/progreso-pasos-pasivo";
import { subirFotoEmpleadoAction } from "@/modules/personal/infrastructure/actions/personal-actions";
import { obtenerCatalogosExpediente } from "@/modules/personal/infrastructure/cache/catalogos-expediente-cache";
import { resolverAltasInlineAction } from "@/modules/personal/infrastructure/actions/registro-actions";
import type { CatalogosExpedienteDTO } from "@/modules/personal/application/dtos/empleado-dto";
import type { RegistroPasosType } from "@/modules/personal/ui/schema/schema-registro-pasos";
import { recolectarAltasInline } from "@/modules/personal/ui/registrar/altas-inline";
import { registroPasosADTO } from "@/modules/personal/ui/registrar/registro-a-dto";
import { deserializarDatosBorrador } from "@/modules/personal/ui/registrar/borrador-registro";
import { DialogoBorrador } from "@/modules/personal/ui/registrar/dialogo-borrador";
import { DialogoSalirRegistro } from "@/modules/personal/ui/registrar/dialogo-salir-registro";
import { useBorradorRegistro } from "@/modules/personal/ui/registrar/use-borrador-registro";
import { AccionesPaso } from "@/modules/personal/ui/registrar/acciones-paso";
import { PasoAcademic } from "@/modules/personal/ui/registrar/paso-academic";
import { PasoBackground } from "@/modules/personal/ui/registrar/paso-background";
import { PasoBasicInfo } from "@/modules/personal/ui/registrar/paso-basic-info";
import { PasoDwelling } from "@/modules/personal/ui/registrar/paso-dwelling";
import { PasoHealth } from "@/modules/personal/ui/registrar/paso-health";
import { PasoPhysicalProfile } from "@/modules/personal/ui/registrar/paso-physical-profile";
import { PasoSupplementaryTraining } from "@/modules/personal/ui/registrar/paso-supplementary-training";
import { MotivoSelect } from "@/modules/cargos/ui/components/motivo-select";

import type { CatalogoPasivoDTO } from "../application/dtos/pasivos-dto";
import {
  getTiposNominaAction,
  registrarPasivoCompletoAction,
} from "../infrastructure/actions/pasivos-actions";

type Acumulado = Partial<RegistroPasosType>;

const valoresIniciales = {
  cedulaidentidad: "",
  nombres: "",
  apellidos: "",
  file: null,
  fecha_nacimiento: undefined,
  nacionalidad_id: 0,
  sexoid: 0,
  estadoCivil: 0,
  correo: "",
  correoAlternativo: "",
  telefono_movil: "",
  telefono_habitacion: "",
  carnet_patria: "",
  carnet_patria_serial: "",
  contacto_emergencia: [],
  formacion_academica: [{ nivel_Academico_id: 0, carrera_id: undefined, mencion_id: undefined, institucion_id: undefined }],
  formacion_complementaria: [],
  antecedentes: [{ organismo_id: undefined, fecha_ingreso: undefined, fecha_egreso: undefined }],
  perfil_salud: { grupoSanguineo: 0, discapacidad: [], patologiaCronica: [], alergias: [] },
  perfil_fisico: { tallaCamisa: 0, tallaPantalon: 0, tallaZapatos: 0, tallaChaqueta: 0 },
  datos_vivienda: {
    pais_id: undefined,
    ciudad_region: "",
    direccion_exacta: "",
    estado_id: 0,
    municipio_id: 0,
    parroquia: 0,
    condicion_vivienda_id: 0,
    codigo_postal_id: 0,
  },
} as unknown as RegistroPasosType;

/** `AAAA-MM-DD` → `DD/MM/AAAA` para el resumen (sin cruzar zonas horarias). */
function fechaLegible(iso: string): string {
  const [anio, mes, dia] = iso.split("-");
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : iso;
}

/** Línea de comprobación del resumen: círculo vacío o check según el dato. */
function DatoListo({ listo, children }: { listo: boolean; children: ReactNode }) {
  const Icono = listo ? CheckCircle2 : Circle;
  return (
    <p className="flex items-start gap-2 text-sm">
      <Icono
        className={cn("mt-0.5 size-4 shrink-0", listo ? "text-success" : "text-muted-foreground/60")}
        aria-hidden
      />
      <span className={listo ? "text-foreground" : "text-muted-foreground"}>{children}</span>
    </p>
  );
}

export default function RegistrarPasivoDirectoPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const usuarioCedula = session?.user?.cedula ?? "anon";
  const [paso, setPaso] = useState(0);
  const [tipoNominaId, setTipoNominaId] = useState(0);
  const [motivoId, setMotivoId] = useState(0);
  const [fechaVigencia, setFechaVigencia] = useState(new Date().toISOString().split("T")[0]);
  const [tiposNomina, setTiposNomina] = useState<CatalogoPasivoDTO[]>([]);
  const [valores, setValores] = useState<RegistroPasosType>(valoresIniciales);
  const [catalogos, setCatalogos] = useState<CatalogosExpedienteDTO | null>(null);
  const [cargandoNominas, setCargandoNominas] = useState(true);
  const [errorNominas, setErrorNominas] = useState<string | null>(null);
  const [mostrarSalir, setMostrarSalir] = useState(false);
  const [isPending, startTransition] = useTransition();
  const borrador = useBorradorRegistro({ tipo: "PASIVO", usuarioCedula });
  const extras = {
    tipoNominaId: tipoNominaId || undefined,
    motivoId: motivoId || undefined,
    fechaVigencia,
  };

  // Las nóminas son lo único que bloquea el primer paso: se cargan aparte y
  // actualizan el select en cuanto llegan, sin esperar a los ~15 catálogos del
  // expediente (que tardan varios segundos).
  const cargarNominas = useCallback(
    () =>
      getTiposNominaAction(true)
        .then((nominas) => {
          setTiposNomina(nominas);
          setErrorNominas(null);
        })
        .catch((error: unknown) =>
          setErrorNominas(
            error instanceof Error && error.message
              ? error.message
              : "No fue posible cargar las nóminas de pasivo.",
          ),
        )
        .finally(() => setCargandoNominas(false)),
    [],
  );

  useEffect(() => {
    cargarNominas();
    let vigente = true;
    obtenerCatalogosExpediente()
      .then((cats) => {
        if (vigente) setCatalogos(cats);
      })
      .catch(() => {
        if (vigente) toast.error("No fue posible cargar todos los catálogos del registro.");
      });
    return () => {
      vigente = false;
    };
  }, [cargarNominas]);

  const siguiente = (parcial: Acumulado) => {
    setValores((prev) => ({ ...prev, ...parcial }));
    const nuevoPaso = paso + 1;
    setPaso(nuevoPaso);
    void borrador.guardarAhora(parcial, nuevoPaso, extras);
  };

  const atras = (parcial: object) => {
    const nuevoPaso = Math.max(0, paso - 1);
    setValores((prev) => ({ ...prev, ...parcial }));
    setPaso(nuevoPaso);
    void borrador.guardarAhora(parcial, nuevoPaso, extras);
  };

  const guardarConAviso = async (parcial: object = {}) => {
    const res = await borrador.guardarAhora(parcial, paso, extras);
    if (res?.ok) toast.success("Borrador guardado.");
    else if (res) toast.error(res.mensaje);
  };

  const cancelar = (parcial: object = {}) => {
    borrador.programar(parcial, paso, extras);
    setMostrarSalir(true);
  };

  const continuarDesdePension = () => {
    void borrador.guardarAhora(undefined, 1, extras);
    setPaso(1);
  };

  const actualizarPension = (cambios: {
    tipoNominaId?: number;
    motivoId?: number;
    fechaVigencia?: string;
  }) => {
    borrador.programar({}, 0, { ...extras, ...cambios });
  };

  const continuarBorrador = () => {
    if (!borrador.pendiente) return;
    const { borrador: guardado, foto } = borrador.pendiente;
    setValores({
      ...valoresIniciales,
      ...deserializarDatosBorrador(guardado.datos),
      file: foto ?? null,
    } as RegistroPasosType);
    setTipoNominaId(guardado.tipoNominaId ?? 0);
    setMotivoId(guardado.motivoId ?? 0);
    if (guardado.fechaVigencia) setFechaVigencia(guardado.fechaVigencia);
    setPaso(guardado.paso);
    borrador.setPendiente(null);
  };

  const guardarYSalir = async () => {
    const res = await borrador.guardarAhora(undefined, paso, extras);
    if (res && !res.ok) {
      toast.error(res.mensaje);
      return;
    }
    setMostrarSalir(false);
    router.push("/pasivos/consultar");
  };

  const descartarYSalir = async () => {
    await borrador.descartar();
    setMostrarSalir(false);
    router.push("/pasivos/consultar");
  };

  const finalizar = (parcial: Acumulado) => {
    const completo = { ...valores, ...parcial } as RegistroPasosType;
    setValores(completo);
    startTransition(async () => {
      try {
        const { solicitudes, aplicar } = recolectarAltasInline(completo);
        let conIds = completo;
        if (solicitudes.length > 0) {
          const altas = await resolverAltasInlineAction(solicitudes);
          if ("error" in altas) {
            toast.error(altas.error);
            return;
          }
          conIds = aplicar(altas.ok.map((a) => a.id));
        }
        const dto = registroPasosADTO(conIds);
        const resultado = await registrarPasivoCompletoAction(dto, tipoNominaId, motivoId, fechaVigencia);
        if (resultado && typeof resultado === "object" && "error" in resultado) {
          toast.error((resultado as { error: string }).error);
          return;
        }
        if (completo.file) {
          const formData = new FormData();
          formData.append("file", completo.file);
          try {
            const foto = await subirFotoEmpleadoAction(completo.cedulaidentidad.trim(), formData);
            if (foto && typeof foto === "object" && "error" in foto) {
              const falloFoto = foto as { error: string; errores?: Record<string, string[]> };
              const detalle = falloFoto.errores?.file?.[0] ?? falloFoto.error;
              toast.error(`El pasivo se registró, pero la foto no se pudo subir: ${detalle}`);
            }
          } catch {
            toast.error("El pasivo se registró, pero no fue posible subir la foto.");
          }
        }
        await borrador.descartar();
        toast.success("Pasivo registrado exitosamente");
        router.push("/pasivos/consultar");
      } catch (error) {
        toast.error(error instanceof Error && error.message ? error.message : "Ocurrió un error");
      }
    });
  };

  const acciones = {
    onCambio: (parcial: object) => borrador.programar(parcial, paso, extras),
    onGuardar: guardarConAviso,
    onAtras: atras,
    guardando: borrador.guardando,
    guardadoEn: borrador.guardadoEn,
    errorGuardado: borrador.errorGuardado,
    hayCambios: borrador.hayCambios,
    esUltimo: paso === 7,
  };

  if (isPending) {
    return <Loading promiseMessage="Registrando Personal Pasivo" className="w-full h-full m-auto" />;
  }

  if (borrador.cargando) {
    return <Loading promiseMessage="Verificando borrador…" className="w-full h-full m-auto" />;
  }

  if (borrador.pendiente) {
    return (
      <DialogoBorrador
        borrador={borrador.pendiente.borrador}
        onContinuar={continuarBorrador}
        onDescartar={() => void borrador.descartar()}
      />
    );
  }

  const comunes = { catalogos, isLoadingCatalogos: catalogos === null, acciones };
  const hoy = new Date().toISOString().split("T")[0];

  const fechaValida = Boolean(fechaVigencia) && fechaVigencia <= hoy;
  const nominaElegida = tiposNomina.find((t) => t.id === tipoNominaId);
  const puedeContinuar =
    Boolean(tipoNominaId && motivoId && fechaValida) && !cargandoNominas && !errorNominas;

  const contenidoPension = (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        if (puedeContinuar) continuarDesdePension();
      }}
      className="flex flex-col gap-5"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Datos de pensión</CardTitle>
            <CardDescription>
              Solo se muestran las nóminas de jubilados y pensionados.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="tipo-nomina-pasivo">Tipo de nómina</Label>
              <Select
                value={tipoNominaId ? String(tipoNominaId) : "0"}
                onValueChange={(valor) => {
                  const id = Number(valor);
                  setTipoNominaId(id);
                  actualizarPension({ tipoNominaId: id || undefined });
                }}
                disabled={cargandoNominas}
              >
                <SelectTrigger
                  id="tipo-nomina-pasivo"
                  className="h-11 w-full text-base"
                  aria-busy={cargandoNominas}
                  aria-describedby="tipo-nomina-ayuda"
                >
                  <SelectValue
                    placeholder={
                      cargandoNominas ? "Cargando nóminas…" : "Seleccione una nómina de pasivo"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">
                    {cargandoNominas ? "Cargando nóminas…" : "Seleccione una nómina de pasivo"}
                  </SelectItem>
                  {tiposNomina.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p id="tipo-nomina-ayuda" className="text-xs text-muted-foreground">
                Régimen por el que se jubiló o pensionó la persona.
              </p>
              {cargandoNominas ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Cargando las nóminas de pasivo…
                </p>
              ) : null}
              {errorNominas ? (
                <p role="alert" className="text-sm font-medium text-danger">
                  {errorNominas}{" "}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => {
                      setCargandoNominas(true);
                      cargarNominas();
                    }}
                  >
                    Reintentar
                  </button>
                </p>
              ) : null}
              {!cargandoNominas && !errorNominas && tiposNomina.length === 0 ? (
                <p role="alert" className="text-sm font-medium text-warning">
                  No hay nóminas de pasivo configuradas. Contacte a Administración del sistema.
                </p>
              ) : null}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="motivo-pase-pasivo">
                Tipo de jubilación o pensión <span className="text-danger">*</span>
              </Label>
              <MotivoSelect
                operacion="pase_a_pasivo"
                value={motivoId || null}
                onChange={(id) => {
                  setMotivoId(id);
                  actualizarPension({ motivoId: id || undefined });
                }}
                id="motivo-pase-pasivo"
                placeholder="Seleccione el tipo de jubilación o pensión"
              />
              <p className="text-xs text-muted-foreground">
                Clasifica el motivo del pase a pasivo.
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="fecha-vigencia-pasivo">
                Fecha de vigencia <span className="text-danger">*</span>
              </Label>
              <CampoFecha
                id="fecha-vigencia-pasivo"
                valor={fechaVigencia}
                max={hoy}
                onCambiar={(valor) => {
                  setFechaVigencia(valor);
                  actualizarPension({ fechaVigencia: valor });
                }}
                placeholder="Seleccione la fecha"
                invalido={Boolean(fechaVigencia) && !fechaValida}
                describedBy="fecha-vigencia-ayuda"
              />
              <p id="fecha-vigencia-ayuda" className="text-xs text-muted-foreground">
                Fecha del pase a pasivo o egreso del servicio activo; no puede ser futura.
              </p>
            </div>
          </CardContent>
        </Card>

        <aside aria-label="Resumen del paso" className="flex flex-col gap-3">
          <Card className="border-border/60 bg-muted/30 shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Antes de continuar</CardTitle>
              <CardDescription>Complete los tres datos de la pensión.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <DatoListo listo={Boolean(tipoNominaId)}>
                {nominaElegida?.nombre ?? "Nómina de pasivo"}
              </DatoListo>
              <DatoListo listo={Boolean(motivoId)}>Tipo de jubilación o pensión</DatoListo>
              <DatoListo listo={fechaValida}>
                {fechaValida ? `Vigencia: ${fechaLegible(fechaVigencia)}` : "Fecha de vigencia"}
              </DatoListo>
              <p className="border-t pt-3 text-xs text-muted-foreground">
                Después: datos personales y foto, formación, antecedentes, salud, vestimenta y
                vivienda.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      <AccionesPaso
        tipoSiguiente="submit"
        onGuardar={() => void guardarConAviso()}
        onCancelar={() => cancelar()}
        etiquetaSiguiente="Continuar"
        deshabilitado={!puedeContinuar}
        guardando={borrador.guardando}
        guardadoEn={borrador.guardadoEn}
        errorGuardado={borrador.errorGuardado}
        puedeGuardar={borrador.hayCambios}
      />
    </form>
  );

  const vista = (() => {
    switch (paso) {
      case 1:
        return <PasoBasicInfo key="p1" defaultValues={valores} onSubmit={siguiente} {...comunes} titulo="Registrar Nuevo Pasivo" correoObligatorio="alternativo" />;
      case 2:
        return <PasoAcademic key="p2" defaultValues={valores} onSubmit={siguiente} {...comunes} />;
      case 3:
        return <PasoSupplementaryTraining key="p3" defaultValues={valores} onSubmit={siguiente} catalogos={catalogos} acciones={acciones} />;
      case 4:
        return <PasoBackground key="p4" defaultValues={valores} onSubmit={siguiente} catalogos={catalogos} acciones={acciones} />;
      case 5:
        return <PasoHealth key="p5" defaultValues={valores} onSubmit={siguiente} {...comunes} />;
      case 6:
        return <PasoPhysicalProfile key="p6" defaultValues={valores} onSubmit={siguiente} catalogos={catalogos} acciones={acciones} />;
      default:
        return (
          <PasoDwelling
            key="p7"
            defaultValues={valores}
            onSubmit={finalizar}
            isPending={isPending}
            permitirPais
            {...comunes}
          />
        );
    }
  })();

  return (
    <>
      <PageLayout title="Agregar Pasivo" description="Registro directo de jubilado o pensionado.">
        <div className="mt-6 flex flex-col gap-5">
          <ProgresoPasosPasivo actual={paso} />
          {paso === 0 ? contenidoPension : vista}
        </div>
      </PageLayout>
      <DialogoSalirRegistro
        abierto={mostrarSalir}
        puedeGuardar={borrador.hayCambios}
        onSeguir={() => setMostrarSalir(false)}
        onGuardarSalir={() => void guardarYSalir()}
        onDescartarSalir={() => void descartarYSalir()}
      />
    </>
  );
}
