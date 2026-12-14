import {
  CLAVE_CARNETIZACION_MI_CARNET_ALCANCE,
  CLAVE_CARNETIZACION_MI_CARNET_USUARIOS,
} from "./claves-parametros";

/**
 * Orden de guardado de «Mi carnet». El backend no permite activar «Usuarios
 * específicos» sin una lista válida, así que primero se guardan los usuarios y
 * después el alcance. Guardar al revés hace que la activación falle.
 */
export function cambiosMiCarnet(
  alcance: string,
  usuarios: string,
): { clave: string; valor: string }[] {
  if (alcance === "usuarios_especificos") {
    return [
      { clave: CLAVE_CARNETIZACION_MI_CARNET_USUARIOS, valor: usuarios },
      { clave: CLAVE_CARNETIZACION_MI_CARNET_ALCANCE, valor: alcance },
    ];
  }
  return [{ clave: CLAVE_CARNETIZACION_MI_CARNET_ALCANCE, valor: alcance }];
}
