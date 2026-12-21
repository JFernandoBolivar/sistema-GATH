"use client";

import { Filter, Loader2, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { BarraFiltros, type FiltroActivoChip } from "@/shared/ui/components/barra-filtros";
import { Button } from "@/shared/ui/components/button";
import { CampoFecha as CampoFechaCalendario } from "@/shared/ui/components/campo-fecha";
import { Combobox } from "@/shared/ui/components/combobox";
import { Field } from "@/shared/ui/components/field";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import type { FiltrosGraficoTipo } from "../schema/schema-filtros-graficos";
import {
  getAcademyLevel,
  getBloodGroup,
  getCargo,
  getCarrera,
  getConditionDwelling,
  getCoordination,
  getDependency,
  getDirectionGeneralById,
  getDirectionLine,
  getDisability,
  getGrado,
  getMunicipalitys,
  getNominaPorCategoria,
  getOrganismosAds,
  getPaises,
  getPatologys,
  getRegion,
  getSex,
  getStateByRegion,
  getStatusReport,
} from "../services/reportes-catalogos";

interface Opcion {
  id: number;
  nombre: string;
}

interface RespuestaCatalogo {
  data: Opcion[];
}

function opciones(respuesta: RespuestaCatalogo | undefined): Opcion[] {
  return respuesta?.data ?? [];
}

const ETIQUETAS: Partial<Record<keyof FiltrosGraficoTipo, string>> = {
  dependencia_id: "Dependencia",
  direccion_general_id: "Dirección general",
  direccion_linea_id: "Dirección de línea",
  coordinacion_id: "Coordinación",
  nomina_id: "Tipo de nómina",
  cargo_id: "Cargo",
  grado_id: "Grado",
  estatus_id: "Estatus",
  sexo_id: "Sexo",
  nivel_academico_id: "Nivel académico",
  carrera_id: "Carrera",
  region_id: "Región",
  estado_id: "Estado",
  municipio_id: "Municipio",
  condicion_vivienda_id: "Condición de vivienda",
  pais_id: "País",
  discapacidad_id: "Discapacidad",
  grupo_sanguineo_id: "Grupo sanguíneo",
  patologia_id: "Patología",
  OrganismoAdscrito_id: "Organismo adscrito",
  edad_min: "Edad mínima",
  edad_max: "Edad máxima",
  apn_min: "APN mínimo",
  apn_max: "APN máximo",
  fecha_ingreso_Desde: "Ingreso desde",
  fecha_ingreso_Hasta: "Ingreso hasta",
};

function asignar(
  base: FiltrosGraficoTipo,
  clave: keyof FiltrosGraficoTipo,
  valor: number | string | undefined,
): FiltrosGraficoTipo {
  const siguiente: FiltrosGraficoTipo = { ...base };
  if (valor === undefined || valor === "") {
    delete siguiente[clave];
  } else {
    (siguiente as Record<string, number | string>)[clave] = valor;
  }
  return siguiente;
}

/** Serializa los filtros con claves ordenadas para comparar borrador y aplicados. */
function serializarFiltros(filtros: FiltrosGraficoTipo): string {
  return JSON.stringify(
    Object.entries(filtros)
      .filter(([, valor]) => valor !== undefined && valor !== "")
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function limpiarClaves(
  base: FiltrosGraficoTipo,
  claves: Array<keyof FiltrosGraficoTipo>,
): FiltrosGraficoTipo {
  const siguiente: FiltrosGraficoTipo = { ...base };
  for (const clave of claves) delete siguiente[clave];
  return siguiente;
}

/** A partir de este tamaño el selector pasa a buscador (regla de catálogos largos). */
const UMBRAL_BUSQUEDA = 12;

function CampoSelect({
  id,
  etiqueta,
  valor,
  lista,
  onCambiar,
  placeholder = "Todas",
}: {
  id: string;
  etiqueta: string;
  valor: number | undefined;
  lista: Opcion[];
  onCambiar: (valor: number | undefined) => void;
  placeholder?: string;
}) {
  if (lista.length > UMBRAL_BUSQUEDA) {
    return (
      <Field>
        <Label htmlFor={id}>{etiqueta}</Label>
        <Combobox
          id={id}
          options={[
            { value: "todos", label: placeholder },
            ...lista.map((opcion) => ({ value: String(opcion.id), label: opcion.nombre })),
          ]}
          value={valor !== undefined ? String(valor) : "todos"}
          onChange={(seleccion) => onCambiar(seleccion === "todos" ? undefined : Number(seleccion))}
          placeholder={placeholder}
          searchPlaceholder={`Buscar ${etiqueta.toLowerCase()}…`}
          emptyText="Sin coincidencias."
        />
      </Field>
    );
  }

  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      <Select
        value={valor !== undefined ? String(valor) : "todos"}
        onValueChange={(seleccion) =>
          onCambiar(seleccion === "todos" ? undefined : Number(seleccion))
        }
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">{placeholder}</SelectItem>
          {lista.map((opcion) => (
            <SelectItem key={opcion.id} value={String(opcion.id)}>
              {opcion.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function CampoNumero({
  id,
  etiqueta,
  valor,
  placeholder,
  min,
  max,
  ayuda,
  onCambiar,
}: {
  id: string;
  etiqueta: string;
  valor: number | undefined;
  placeholder?: string;
  min: number;
  max: number;
  ayuda?: string;
  onCambiar: (valor: number | undefined) => void;
}) {
  const [texto, setTexto] = useState(valor !== undefined ? String(valor) : "");
  const [valorPrevio, setValorPrevio] = useState(valor);

  // Sincroniza el texto cuando el valor cambia desde fuera (Limpiar filtros).
  if (valor !== valorPrevio) {
    setValorPrevio(valor);
    setTexto(valor !== undefined ? String(valor) : "");
  }

  const numero = texto === "" ? undefined : Number(texto);
  const fueraDeRango =
    numero !== undefined && (!Number.isFinite(numero) || numero < min || numero > max);

  const confirmar = () => {
    if (texto.trim() === "") {
      onCambiar(undefined);
      return;
    }
    const actual = Number(texto);
    if (!Number.isFinite(actual)) {
      setTexto(valor !== undefined ? String(valor) : "");
      return;
    }
    const ajustado = Math.min(max, Math.max(min, Math.round(actual)));
    setTexto(String(ajustado));
    onCambiar(ajustado);
  };

  return (
    <Field data-invalid={fueraDeRango || undefined}>
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={texto}
        placeholder={placeholder}
        aria-invalid={fueraDeRango || undefined}
        aria-describedby={ayuda ? `${id}-ayuda` : undefined}
        onChange={(evento) => setTexto(evento.target.value.replace(/[^\d]/g, ""))}
        onBlur={confirmar}
        onKeyDown={(evento) => {
          if (evento.key === "Enter") {
            evento.preventDefault();
            confirmar();
          }
        }}
      />
      {ayuda ? (
        <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
      {fueraDeRango ? (
        <p role="alert" className="text-xs text-destructive">
          Debe estar entre {min} y {max}.
        </p>
      ) : null}
    </Field>
  );
}

function CampoFecha({
  id,
  etiqueta,
  valor,
  min,
  max,
  onCambiar,
}: {
  id: string;
  etiqueta: string;
  valor: string | undefined;
  min?: string;
  max?: string;
  onCambiar: (valor: string | undefined) => void;
}) {
  return (
    <Field>
      <Label htmlFor={id}>{etiqueta}</Label>
      <CampoFechaCalendario
        id={id}
        valor={valor ?? ""}
        min={min}
        max={max}
        placeholder="Cualquier fecha"
        onCambiar={(nuevo) => onCambiar(nuevo || undefined)}
      />
    </Field>
  );
}

function Separador({ children }: { children: React.ReactNode }) {
  return (
    <div className="col-span-full mt-1 border-t border-border/60 pt-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {children}
      </p>
    </div>
  );
}

export function FiltrosPanel({
  condicion,
  filtros,
  filtrosAplicados,
  onResumen,
  onCambiar,
  onLimpiar,
  onAplicar,
  totalResultados,
  cargando,
  autoAplicar = false,
}: {
  condicion: "activo" | "pasivo";
  filtros: FiltrosGraficoTipo;
  /** Filtros vigentes (los que alimentan los gráficos y el PDF). */
  filtrosAplicados?: FiltrosGraficoTipo;
  /** Entrega el resumen legible para el PDF. */
  onResumen?: (resumen: { etiqueta: string; valor: string }[]) => void;
  onCambiar: (filtros: FiltrosGraficoTipo) => void;
  onLimpiar: () => void;
  onAplicar: () => void;
  totalResultados?: number;
  cargando: boolean;
  /** Aplica los cambios automáticamente y oculta el botón. */
  autoAplicar?: boolean;
}) {
  const [mostrarMas, setMostrarMas] = useState(false);

  const { data: dependencias } = useSWR("rg:dependencias", getDependency);
  const { data: direccionesGenerales } = useSWR(
    filtros.dependencia_id ? ["rg:direcciones-generales", filtros.dependencia_id] : null,
    () => getDirectionGeneralById(filtros.dependencia_id),
  );
  const { data: direccionesLinea } = useSWR(
    filtros.direccion_general_id ? ["rg:direcciones-linea", filtros.direccion_general_id] : null,
    () => getDirectionLine(filtros.direccion_general_id),
  );
  const { data: coordinaciones } = useSWR(
    filtros.direccion_linea_id ? ["rg:coordinaciones", filtros.direccion_linea_id] : null,
    () => getCoordination(filtros.direccion_linea_id),
  );
  const { data: nominas } = useSWR(["rg:nominas", condicion], () =>
    getNominaPorCategoria(condicion === "pasivo" ? "pasivos" : "empleados"),
  );
  const { data: cargos } = useSWR("rg:cargos", getCargo);
  const { data: sexos } = useSWR("rg:sexos", getSex);

  // Catálogos secundarios: solo se piden cuando el usuario abre «Más filtros».
  // Grado y Estatus están en los filtros visibles: se cargan siempre.
  const { data: grados } = useSWR("rg:grados", getGrado);
  const { data: estatus } = useSWR("rg:estatus", getStatusReport);
  const { data: niveles } = useSWR(mostrarMas ? "rg:niveles" : null, getAcademyLevel);
  const { data: carreras } = useSWR(mostrarMas ? "rg:carreras" : null, () => getCarrera());
  const { data: regiones } = useSWR(mostrarMas ? "rg:regiones" : null, getRegion);
  const { data: estados } = useSWR(
    mostrarMas && filtros.region_id ? ["rg:estados", filtros.region_id] : null,
    () => getStateByRegion(filtros.region_id),
  );
  const { data: municipios } = useSWR(
    mostrarMas && filtros.estado_id ? ["rg:municipios", filtros.estado_id] : null,
    () => getMunicipalitys(filtros.estado_id),
  );
  const { data: condiciones } = useSWR(
    mostrarMas ? "rg:condiciones-vivienda" : null,
    getConditionDwelling,
  );
  const { data: paises } = useSWR(mostrarMas ? "rg:paises" : null, getPaises);
  const { data: discapacidades } = useSWR(mostrarMas ? "rg:discapacidades" : null, getDisability);
  const { data: gruposSanguineos } = useSWR(
    mostrarMas ? "rg:grupos-sanguineos" : null,
    getBloodGroup,
  );
  const { data: patologias } = useSWR(mostrarMas ? "rg:patologias" : null, getPatologys);
  const { data: organismos } = useSWR("rg:organismos", getOrganismosAds);

  const mapaOpciones: Partial<Record<keyof FiltrosGraficoTipo, Opcion[]>> = {
    dependencia_id: opciones(dependencias),
    direccion_general_id: opciones(direccionesGenerales),
    direccion_linea_id: opciones(direccionesLinea),
    coordinacion_id: opciones(coordinaciones),
    nomina_id: opciones(nominas),
    cargo_id: opciones(cargos),
    grado_id: opciones(grados),
    estatus_id: opciones(estatus),
    sexo_id: opciones(sexos),
    nivel_academico_id: opciones(niveles),
    carrera_id: opciones(carreras),
    region_id: opciones(regiones),
    estado_id: opciones(estados),
    municipio_id: opciones(municipios),
    condicion_vivienda_id: opciones(condiciones),
    pais_id: opciones(paises),
    discapacidad_id: opciones(discapacidades),
    grupo_sanguineo_id: opciones(gruposSanguineos),
    patologia_id: opciones(patologias),
    OrganismoAdscrito_id: opciones(organismos),
  };

  const valorLegible = (clave: keyof FiltrosGraficoTipo, valor: number | string): string => {
    const lista = mapaOpciones[clave];
    if (lista) {
      const encontrada = lista.find((opcion) => String(opcion.id) === String(valor));
      if (encontrada) return encontrada.nombre;
    }
    return String(valor);
  };

  const chips: FiltroActivoChip[] = (Object.keys(filtros) as Array<keyof FiltrosGraficoTipo>)
    .filter((clave) => filtros[clave] !== undefined && filtros[clave] !== "")
    .map((clave) => ({
      id: String(clave),
      label: ETIQUETAS[clave] ?? String(clave),
      valorLegible: valorLegible(clave, filtros[clave] as number | string),
      onRemover: () => onCambiar(asignar(filtros, clave, undefined)),
    }));

  // Resumen legible de los filtros aplicados (no del borrador) para el PDF.
  const resumen = (Object.keys(filtrosAplicados ?? {}) as Array<keyof FiltrosGraficoTipo>)
    .filter((clave) => filtrosAplicados?.[clave] !== undefined && filtrosAplicados?.[clave] !== "")
    .map((clave) => ({
      etiqueta: ETIQUETAS[clave] ?? String(clave),
      valor: valorLegible(clave, filtrosAplicados?.[clave] as number | string),
    }));
  const resumenClave = JSON.stringify(resumen);
  const hayCambiosSinAplicar =
    serializarFiltros(filtros) !== serializarFiltros(filtrosAplicados ?? {});
  useEffect(() => {
    onResumen?.(JSON.parse(resumenClave) as { etiqueta: string; valor: string }[]);
  }, [resumenClave, onResumen]);

  const limpiarTodo = () => {
    setMostrarMas(false);
    onLimpiar();
  };
  const hoy = new Date().toISOString().slice(0, 10);

  return (
    <BarraFiltros
      titulo="Filtros del panel"
      descripcion="Segmente la plantilla por estructura, cargo, persona, antigüedad y vivienda. Los filtros se aplican a todos los gráficos."
      icono={SlidersHorizontal}
      totalResultados={totalResultados}
      etiquetaResultados="personas"
      hayFiltrosActivos={chips.length > 0}
      conteoFiltrosActivos={chips.length}
      onLimpiarFiltros={limpiarTodo}
      chipsActivos={chips}
      columnasEscritorio={mostrarMas ? 2 : 5}
      accionesSuperiores={
        autoAplicar ? (
          <span className="text-xs text-muted-foreground" role="status">
            {cargando ? "Actualizando…" : "Los cambios se aplican al instante"}
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {hayCambiosSinAplicar ? (
              <span className="text-xs font-medium text-warning">Cambios sin aplicar</span>
            ) : null}
            <Button type="button" onClick={onAplicar} disabled={cargando}>
              {cargando ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Filter className="size-4" aria-hidden="true" />
              )}
              Aplicar filtros
            </Button>
          </div>
        )
      }
    >
      <CampoSelect
        id="filtro-dependencia"
        etiqueta="Dependencia"
        valor={filtros.dependencia_id}
        lista={opciones(dependencias)}
        onCambiar={(valor) => {
          const siguiente = asignar(filtros, "dependencia_id", valor);
          onCambiar(
            limpiarClaves(siguiente, [
              "direccion_general_id",
              "direccion_linea_id",
              "coordinacion_id",
            ]),
          );
        }}
      />
      <CampoSelect
        id="filtro-direccion-general"
        etiqueta="Dirección general"
        valor={filtros.direccion_general_id}
        lista={opciones(direccionesGenerales)}
        onCambiar={(valor) => {
          const siguiente = asignar(filtros, "direccion_general_id", valor);
          onCambiar(limpiarClaves(siguiente, ["direccion_linea_id", "coordinacion_id"]));
        }}
      />
      <CampoSelect
        id="filtro-direccion-linea"
        etiqueta="Dirección de línea"
        valor={filtros.direccion_linea_id}
        lista={opciones(direccionesLinea)}
        onCambiar={(valor) => {
          const siguiente = asignar(filtros, "direccion_linea_id", valor);
          onCambiar(limpiarClaves(siguiente, ["coordinacion_id"]));
        }}
      />
      <CampoSelect
        id="filtro-coordinacion"
        etiqueta="Coordinación"
        valor={filtros.coordinacion_id}
        lista={opciones(coordinaciones)}
        onCambiar={(valor) => onCambiar(asignar(filtros, "coordinacion_id", valor))}
      />

      <CampoSelect
        id="filtro-nomina"
        etiqueta="Tipo de nómina"
        valor={filtros.nomina_id}
        lista={opciones(nominas)}
        onCambiar={(valor) => onCambiar(asignar(filtros, "nomina_id", valor))}
      />
      <CampoSelect
        id="filtro-cargo"
        etiqueta="Cargo"
        valor={filtros.cargo_id}
        lista={opciones(cargos)}
        onCambiar={(valor) => onCambiar(asignar(filtros, "cargo_id", valor))}
      />
      <CampoSelect
        id="filtro-grado"
        etiqueta="Grado"
        valor={filtros.grado_id}
        lista={opciones(grados)}
        onCambiar={(valor) => onCambiar(asignar(filtros, "grado_id", valor))}
      />
      <CampoSelect
        id="filtro-estatus"
        etiqueta="Estatus"
        valor={filtros.estatus_id}
        lista={opciones(estatus)}
        onCambiar={(valor) => onCambiar(asignar(filtros, "estatus_id", valor))}
      />
      <CampoSelect
        id="filtro-organismo"
        etiqueta="Organismo adscrito"
        valor={filtros.OrganismoAdscrito_id}
        lista={opciones(organismos)}
        onCambiar={(valor) => onCambiar(asignar(filtros, "OrganismoAdscrito_id", valor))}
      />
      <CampoSelect
        id="filtro-sexo"
        etiqueta="Sexo"
        valor={filtros.sexo_id}
        lista={opciones(sexos)}
        onCambiar={(valor) => onCambiar(asignar(filtros, "sexo_id", valor))}
      />

      {mostrarMas ? (
        <>
          <Separador>Edad y antigüedad</Separador>
          <CampoNumero
            id="filtro-edad-min"
            etiqueta="Edad mínima"
            valor={filtros.edad_min}
            placeholder="Ej. 25"
            min={18}
            max={100}
            ayuda="18 a 100 años"
            onCambiar={(valor) => {
              let siguiente = asignar(filtros, "edad_min", valor);
              if (
                valor !== undefined &&
                filtros.edad_max !== undefined &&
                valor > filtros.edad_max
              ) {
                siguiente = asignar(siguiente, "edad_max", undefined);
              }
              onCambiar(siguiente);
            }}
          />
          <CampoNumero
            id="filtro-edad-max"
            etiqueta="Edad máxima"
            valor={filtros.edad_max}
            placeholder="Ej. 45"
            min={18}
            max={100}
            ayuda="18 a 100 años"
            onCambiar={(valor) => {
              let siguiente = asignar(filtros, "edad_max", valor);
              if (
                valor !== undefined &&
                filtros.edad_min !== undefined &&
                valor < filtros.edad_min
              ) {
                siguiente = asignar(siguiente, "edad_min", undefined);
              }
              onCambiar(siguiente);
            }}
          />
          <CampoNumero
            id="filtro-apn-min"
            etiqueta="Años de servicio (APN) mínimo"
            valor={filtros.apn_min}
            placeholder="Ej. 1"
            min={0}
            max={60}
            ayuda="0 a 60 años"
            onCambiar={(valor) => {
              let siguiente = asignar(filtros, "apn_min", valor);
              if (valor !== undefined && filtros.apn_max !== undefined && valor > filtros.apn_max) {
                siguiente = asignar(siguiente, "apn_max", undefined);
              }
              onCambiar(siguiente);
            }}
          />
          <CampoNumero
            id="filtro-apn-max"
            etiqueta="Años de servicio (APN) máximo"
            valor={filtros.apn_max}
            placeholder="Ej. 20"
            min={0}
            max={60}
            ayuda="0 a 60 años"
            onCambiar={(valor) => {
              let siguiente = asignar(filtros, "apn_max", valor);
              if (valor !== undefined && filtros.apn_min !== undefined && valor < filtros.apn_min) {
                siguiente = asignar(siguiente, "apn_min", undefined);
              }
              onCambiar(siguiente);
            }}
          />
          <CampoFecha
            id="filtro-ingreso-desde"
            etiqueta="Ingreso desde"
            valor={filtros.fecha_ingreso_Desde}
            max={filtros.fecha_ingreso_Hasta ?? hoy}
            onCambiar={(valor) => {
              let siguiente = asignar(filtros, "fecha_ingreso_Desde", valor);
              if (valor && filtros.fecha_ingreso_Hasta && valor > filtros.fecha_ingreso_Hasta) {
                siguiente = asignar(siguiente, "fecha_ingreso_Hasta", undefined);
              }
              onCambiar(siguiente);
            }}
          />
          <CampoFecha
            id="filtro-ingreso-hasta"
            etiqueta="Ingreso hasta"
            valor={filtros.fecha_ingreso_Hasta}
            min={filtros.fecha_ingreso_Desde}
            max={hoy}
            onCambiar={(valor) => {
              let siguiente = asignar(filtros, "fecha_ingreso_Hasta", valor);
              if (valor && filtros.fecha_ingreso_Desde && valor < filtros.fecha_ingreso_Desde) {
                siguiente = asignar(siguiente, "fecha_ingreso_Desde", undefined);
              }
              onCambiar(siguiente);
            }}
          />

          <Separador>Formación</Separador>
          <CampoSelect
            id="filtro-nivel-academico"
            etiqueta="Nivel académico"
            valor={filtros.nivel_academico_id}
            lista={opciones(niveles)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "nivel_academico_id", valor))}
          />
          <CampoSelect
            id="filtro-carrera"
            etiqueta="Carrera"
            valor={filtros.carrera_id}
            lista={opciones(carreras)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "carrera_id", valor))}
          />

          <Separador>Ubicación</Separador>
          <CampoSelect
            id="filtro-pais"
            etiqueta="País"
            valor={filtros.pais_id}
            lista={opciones(paises)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "pais_id", valor))}
          />
          <CampoSelect
            id="filtro-region"
            etiqueta="Región"
            valor={filtros.region_id}
            lista={opciones(regiones)}
            onCambiar={(valor) => {
              const siguiente = asignar(filtros, "region_id", valor);
              onCambiar(limpiarClaves(siguiente, ["estado_id", "municipio_id"]));
            }}
          />
          <CampoSelect
            id="filtro-estado"
            etiqueta="Estado"
            valor={filtros.estado_id}
            lista={opciones(estados)}
            onCambiar={(valor) => {
              const siguiente = asignar(filtros, "estado_id", valor);
              onCambiar(limpiarClaves(siguiente, ["municipio_id"]));
            }}
          />
          <CampoSelect
            id="filtro-municipio"
            etiqueta="Municipio"
            valor={filtros.municipio_id}
            lista={opciones(municipios)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "municipio_id", valor))}
          />

          <Separador>Vivienda y salud</Separador>
          <CampoSelect
            id="filtro-condicion-vivienda"
            etiqueta="Condición de vivienda"
            valor={filtros.condicion_vivienda_id}
            lista={opciones(condiciones)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "condicion_vivienda_id", valor))}
          />
          <CampoSelect
            id="filtro-discapacidad"
            etiqueta="Discapacidad"
            valor={filtros.discapacidad_id}
            lista={opciones(discapacidades)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "discapacidad_id", valor))}
          />
          <CampoSelect
            id="filtro-grupo-sanguineo"
            etiqueta="Grupo sanguíneo"
            valor={filtros.grupo_sanguineo_id}
            lista={opciones(gruposSanguineos)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "grupo_sanguineo_id", valor))}
          />
          <CampoSelect
            id="filtro-patologia"
            etiqueta="Patología"
            valor={filtros.patologia_id}
            lista={opciones(patologias)}
            onCambiar={(valor) => onCambiar(asignar(filtros, "patologia_id", valor))}
          />
        </>
      ) : null}

      <div className="col-span-full flex justify-start">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setMostrarMas((valor) => !valor)}
          aria-expanded={mostrarMas}
        >
          {mostrarMas
            ? "Ocultar filtros adicionales"
            : "Más filtros (edad, APN, formación, vivienda…)"}
        </Button>
      </div>
    </BarraFiltros>
  );
}
