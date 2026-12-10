import type { RegistroPasosType } from "../schema/schema-registro-pasos";

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Serializa el estado del wizard al JSON que acepta el servidor (sin foto). */
export function serializarDatosBorrador(valores: object): Record<string, unknown> {
  const { file: _file, ...resto } = valores as { file?: unknown };
  return JSON.parse(
    JSON.stringify(resto, (_clave, valor) =>
      valor instanceof Date ? valor.toISOString() : valor,
    ),
  ) as Record<string, unknown>;
}

function revivirFechas(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(revivirFechas);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>).map(([clave, hijo]) => [
        clave,
        revivirFechas(hijo),
      ]),
    );
  }
  if (typeof valor === "string" && ISO.test(valor)) return new Date(valor);
  return valor;
}

/** Restaura las fechas ISO del borrador a `Date` antes de pasarlas a RHF. */
export function deserializarDatosBorrador(
  datos: Record<string, unknown>,
): Partial<RegistroPasosType> {
  return revivirFechas(datos) as Partial<RegistroPasosType>;
}
