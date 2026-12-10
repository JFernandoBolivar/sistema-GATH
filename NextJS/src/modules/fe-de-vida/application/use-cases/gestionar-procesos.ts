import type {
  DatosProceso,
  DatosProrroga,
  DatosProrrogaLote,
  FiltrosCobertura,
  FiltrosProcesos,
  RepoFeDeVida,
} from "../../domain/ports/repo-fe-de-vida";
import type {
  CoberturaDTO,
  PaginaDTO,
  ProcesoDTO,
  ProrrogaDTO,
  TipoPensionDTO,
} from "../dtos/fe-de-vida-dto";
import { exigirTexto } from "./gestionar-fe-de-vida-bienestar";
import { normalizarPagina, vacioAUndefined } from "./paginacion";

export function validarDatosProceso(d: DatosProceso): DatosProceso {
  const nombre = d.nombre.trim();
  if (!nombre) throw new Error("El nombre del proceso es obligatorio.");
  const apertura = Date.parse(d.apertura);
  const cierre = Date.parse(d.cierre);
  if (Number.isNaN(apertura) || Number.isNaN(cierre)) {
    throw new Error("Las fechas de apertura y cierre son obligatorias.");
  }
  if (cierre <= apertura) throw new Error("El cierre debe ser posterior a la apertura.");
  return { ...d, nombre, tiposNomina: [...new Set(d.tiposNomina)] };
}

export function listarProcesos(
  repo: RepoFeDeVida,
  filtros: Partial<FiltrosProcesos> = {},
): Promise<PaginaDTO<ProcesoDTO>> {
  return repo.listarProcesos({
    ...normalizarPagina(filtros.limit, filtros.offset),
    estado: vacioAUndefined(filtros.estado),
  });
}

export function listarTiposPension(repo: RepoFeDeVida): Promise<TipoPensionDTO[]> {
  return repo.listarTiposPension();
}

export async function crearProceso(repo: RepoFeDeVida, datos: DatosProceso): Promise<ProcesoDTO> {
  return repo.crearProceso(validarDatosProceso(datos));
}

export async function editarProceso(
  repo: RepoFeDeVida,
  id: string,
  datos: DatosProceso,
): Promise<ProcesoDTO> {
  return repo.editarProceso(id, validarDatosProceso(datos));
}

export function abrirProceso(repo: RepoFeDeVida, id: string): Promise<ProcesoDTO> {
  return repo.abrirProceso(id);
}

export function cerrarProceso(repo: RepoFeDeVida, id: string): Promise<ProcesoDTO> {
  return repo.cerrarProceso(id);
}

export function listarProrrogas(repo: RepoFeDeVida, procesoId: string): Promise<ProrrogaDTO[]> {
  return repo.listarProrrogas(procesoId);
}

/** Prórroga individual (con cédula) o general (sin cédula); el motivo es obligatorio. */
export async function prorrogarProceso(
  repo: RepoFeDeVida,
  procesoId: string,
  datos: DatosProrroga,
): Promise<ProrrogaDTO> {
  if (Number.isNaN(Date.parse(datos.nuevaFechaLimite))) {
    throw new Error("La nueva fecha límite es obligatoria.");
  }
  const cedula = datos.cedula?.trim();
  if (cedula && !/^\d{5,10}$/.test(cedula)) throw new Error("La cédula debe tener entre 5 y 10 dígitos.");
  return repo.prorrogar(procesoId, {
    nuevaFechaLimite: datos.nuevaFechaLimite,
    motivo: exigirTexto(datos.motivo, "El motivo"),
    cedula: cedula || undefined,
  });
}

/** Concede una prórroga individual a cada cédula seleccionada, en una sola operación. */
export async function prorrogarProcesoLote(
  repo: RepoFeDeVida,
  procesoId: string,
  datos: DatosProrrogaLote,
): Promise<ProrrogaDTO[]> {
  if (Number.isNaN(Date.parse(datos.nuevaFechaLimite))) {
    throw new Error("La nueva fecha límite es obligatoria.");
  }
  const cedulas = [...new Set(datos.cedulas.map((c) => c.trim()).filter(Boolean))];
  if (cedulas.length === 0) throw new Error("Seleccione al menos un pasivo.");
  if (cedulas.length > 200) throw new Error("Se pueden prorrogar hasta 200 pasivos a la vez.");
  const invalidas = cedulas.filter((c) => !/^\d{5,10}$/.test(c));
  if (invalidas.length > 0) throw new Error("Hay cédulas con formato inválido.");
  return repo.prorrogarLote(procesoId, {
    nuevaFechaLimite: datos.nuevaFechaLimite,
    motivo: exigirTexto(datos.motivo, "El motivo"),
    cedulas,
  });
}

/** Extiende la prórroga vigente: la anterior queda como historial reemplazado. */
export async function extenderProrroga(
  repo: RepoFeDeVida,
  procesoId: string,
  prorrogaId: string,
  datos: DatosProrroga,
): Promise<ProrrogaDTO> {
  if (Number.isNaN(Date.parse(datos.nuevaFechaLimite))) {
    throw new Error("La nueva fecha límite es obligatoria.");
  }
  return repo.extenderProrroga(procesoId, prorrogaId, {
    nuevaFechaLimite: datos.nuevaFechaLimite,
    motivo: exigirTexto(datos.motivo, "El motivo"),
  });
}

export function listarCobertura(
  repo: RepoFeDeVida,
  filtros: Partial<FiltrosCobertura> = {},
): Promise<PaginaDTO<CoberturaDTO>> {
  return repo.listarCobertura({
    ...normalizarPagina(filtros.limit, filtros.offset),
    texto: vacioAUndefined(filtros.texto),
    tipoNominaId: filtros.tipoNominaId && filtros.tipoNominaId > 0 ? filtros.tipoNominaId : undefined,
    sinCorreo: filtros.sinCorreo || undefined,
    sinCuenta: filtros.sinCuenta || undefined,
  });
}
