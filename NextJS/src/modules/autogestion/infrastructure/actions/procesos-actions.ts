"use server";

import { generateTraceId } from "@/shared/infrastructure/logging/trace-context";
import { logAudit } from "@/shared/infrastructure/logging/logger-server";
import { errorDeAccion, handleSessionExpired } from "@/shared/infrastructure/http/errors";
import type {
  CatalogoAlcanceDTO,
  CoberturaProcesoDTO,
  DatosProcesoDTO,
  PaginaProcesosDTO,
  ParticipanteProcesoDTO,
  ProcesoDTO,
  TrabajadorAlcanceDTO,
  ProrrogaProcesoDTO,
} from "../../application/dtos/proceso-dto";
import type { ResultadoAccion } from "../../application/dtos/solicitud-dto";
import { procesosApi } from "../http/procesos-api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idValido(id: string): string {
  if (!UUID.test(id)) throw new Error("El identificador del proceso no es válido.");
  return id;
}

async function ejecutar<T>(
  nombre: string,
  mensajeOk: string,
  mensajeError: string,
  fn: () => Promise<T>,
): Promise<ResultadoAccion<T>> {
  const traceId = generateTraceId();
  const inicio = Date.now();
  try {
    const datos = await fn();
    await logAudit({ traceId, action: nombre, status: "SUCCESS", durationMs: Date.now() - inicio });
    return { ok: true, mensaje: mensajeOk, datos };
  } catch (error) {
    await logAudit({ traceId, action: nombre, status: "FAILED", durationMs: Date.now() - inicio });
    handleSessionExpired(error);
    const err = errorDeAccion(error, mensajeError);
    return { ok: false, mensaje: err.error, errores: err.errores };
  }
}

export async function listarProcesosAction(filtros: {
  estado?: string;
  q?: string;
  limit: number;
  offset: number;
}): Promise<ResultadoAccion<PaginaProcesosDTO>> {
  return ejecutar("listarProcesosAction", "", "No se pudieron cargar los procesos.", async () => {
    const res = await procesosApi.listar(filtros);
    return res.data;
  });
}

export async function obtenerProcesoAction(id: string): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("obtenerProcesoAction", "", "No se pudo cargar el proceso.", async () => {
    const res = await procesosApi.obtener(idValido(id));
    return res.data;
  });
}

export async function crearProcesoAction(
  datos: DatosProcesoDTO,
): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("crearProcesoAction", "Proceso creado.", "No se pudo crear el proceso.", async () => {
    const res = await procesosApi.crear(datos);
    return res.data;
  });
}

export async function editarProcesoAction(
  id: string,
  datos: Partial<DatosProcesoDTO>,
): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar(
    "editarProcesoAction",
    "Proceso actualizado.",
    "No se pudo actualizar el proceso.",
    async () => {
      const res = await procesosApi.editar(idValido(id), datos);
      return res.data;
    },
  );
}

export async function abrirProcesoAction(id: string): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("abrirProcesoAction", "Proceso abierto.", "No se pudo abrir el proceso.", async () => {
    const res = await procesosApi.abrir(idValido(id));
    return res.data;
  });
}

export async function anularProcesoAction(
  id: string,
  motivo: string,
): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("anularProcesoAction", "Proceso anulado.", "No se pudo anular el proceso.", async () => {
    const res = await procesosApi.anular(idValido(id), motivo);
    return res.data;
  });
}

export async function eliminarProcesoAction(id: string): Promise<ResultadoAccion<{ eliminado: boolean }>> {
  return ejecutar("eliminarProcesoAction", "Proceso eliminado.", "No se pudo eliminar el proceso.", async () => {
    const res = await procesosApi.eliminar(idValido(id));
    return res.data;
  });
}

export async function descargarCoberturaProcesoAction(id: string): Promise<Blob> {
  return procesosApi.exportarCobertura(idValido(id));
}

export async function cerrarProcesoAction(id: string): Promise<ResultadoAccion<ProcesoDTO>> {
  return ejecutar("cerrarProcesoAction", "Proceso cerrado.", "No se pudo cerrar el proceso.", async () => {
    const res = await procesosApi.cerrar(idValido(id));
    return res.data;
  });
}

export async function obtenerCoberturaProcesoAction(
  id: string,
): Promise<ResultadoAccion<CoberturaProcesoDTO>> {
  return ejecutar(
    "obtenerCoberturaProcesoAction",
    "",
    "No se pudo cargar la cobertura.",
    async () => {
      const res = await procesosApi.cobertura(idValido(id));
      return res.data;
    },
  );
}

export async function listarCatalogoAlcanceAction(): Promise<ResultadoAccion<CatalogoAlcanceDTO>> {
  return ejecutar(
    "listarCatalogoAlcanceAction",
    "",
    "No se pudieron cargar las unidades organizativas.",
    async () => {
      const res = await procesosApi.catalogoAlcance();
      return res.data;
    },
  );
}

export async function listarProrrogasProcesoAction(
  id: string,
): Promise<ResultadoAccion<ProrrogaProcesoDTO[]>> {
  return ejecutar(
    "listarProrrogasProcesoAction",
    "",
    "No se pudieron cargar las prórrogas.",
    async () => {
      const res = await procesosApi.listarProrrogas(idValido(id));
      return res.data;
    },
  );
}

export async function buscarTrabajadoresAlcanceAction(
  params: { q?: string; condiciones: string[]; cedulas?: string[]; limit?: number },
): Promise<ResultadoAccion<TrabajadorAlcanceDTO[]>> {
  return ejecutar(
    "buscarTrabajadoresAlcanceAction",
    "",
    "No se pudieron cargar los trabajadores.",
    async () => {
      const res = await procesosApi.buscarTrabajadores(params);
      return res.data;
    },
  );
}

export async function buscarParticipantesProcesoAction(
  id: string,
  q = "",
): Promise<ResultadoAccion<ParticipanteProcesoDTO[]>> {
  return ejecutar(
    "buscarParticipantesProcesoAction",
    "",
    "No se pudieron cargar los trabajadores del proceso.",
    async () => {
      const res = await procesosApi.participantes(idValido(id), q);
      return res.data;
    },
  );
}

export async function prorrogarProcesoLoteAction(
  id: string,
  datos: { cedulas: string[]; nueva_fecha_limite: string; motivo: string },
): Promise<ResultadoAccion<ProrrogaProcesoDTO[]>> {
  return ejecutar(
    "prorrogarProcesoLoteAction",
    "Prórrogas concedidas.",
    "No se pudieron conceder las prórrogas.",
    async () => {
      const res = await procesosApi.prorrogarLote(idValido(id), datos);
      return res.data;
    },
  );
}

export async function prorrogarProcesoAction(
  id: string,
  datos: { nueva_fecha_limite: string; motivo: string; cedula?: string },
): Promise<ResultadoAccion<ProrrogaProcesoDTO>> {
  return ejecutar(
    "prorrogarProcesoAction",
    "Prórroga concedida.",
    "No se pudo conceder la prórroga.",
    async () => {
      const res = await procesosApi.prorrogar(idValido(id), datos);
      return res.data;
    },
  );
}

export async function extenderProrrogaProcesoAction(
  id: string,
  prorrogaId: string,
  datos: { nueva_fecha_limite: string; motivo: string },
): Promise<ResultadoAccion<ProrrogaProcesoDTO>> {
  return ejecutar(
    "extenderProrrogaProcesoAction",
    "Prórroga extendida.",
    "No se pudo extender la prórroga.",
    async () => {
      const res = await procesosApi.extenderProrroga(idValido(id), idValido(prorrogaId), datos);
      return res.data;
    },
  );
}
