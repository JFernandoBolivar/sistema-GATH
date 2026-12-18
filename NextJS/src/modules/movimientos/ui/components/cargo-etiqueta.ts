import type { CargoAsignacionDTO } from "@/modules/cargos/application/dtos/cargo-dto";

/** Etiqueta legible de un puesto: código, cargo, y titular con nombre y cédula si existen. */
export function etiquetaCargo(c: CargoAsignacionDTO): string {
  const nombre = c.empleadoNombre?.trim();
  const cedula = c.empleadoCedula?.trim();
  const titular =
    nombre && cedula ? `${nombre} (C.I. ${cedula})` : nombre || (cedula ? `C.I. ${cedula}` : "");
  const ocupante = titular ? ` — Titular: ${titular}` : " — (Vacante)";
  return `${c.codigo} - ${c.denominacionNombre} (${c.especificaNombre})${ocupante}`;
}
