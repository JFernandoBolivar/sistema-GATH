/**
 * Entidades de Dominio de Reportes (Regla R1).
 */
export interface ReporteItemPersonal {
  cedula: string;
  nombreCompleto: string;
  dependencia: string;
  cargo: string;
  tipoPersonal: string;
  fechaIngreso: string;
  totalAnosApn: number;
  /** `true` cuando el trabajador no tiene fecha de ingreso: el APN se muestra «—». */
  sinFechaApn: boolean;
}

export interface ReporteItemPasivo {
  cedula: string;
  nombreCompleto: string;
  nombres?: string;
  apellidos?: string;
  tipoPersonal: string;
  tipoPasivo: string;
  pais: string;
  fechaEgreso: string;
  motivoEgreso?: string;
  contacto: string;
}

export interface ReporteItemVacante {
  id: number;
  codigoNomina: string | null;
  denominacionCargo: string;
  dependencia: string;
  direccionGeneral: string;
}

export interface ReporteItemFamiliar {
  cedulaFamiliar: string;
  nombres: string;
  apellidos: string;
  parentesco: string;
  sexo: string;
  fechaNacimiento: string;
  cedulaEmpleado: string;
}

export interface ReporteItemCodigo {
  codigo: string;
  cargo: string;
  cargoEspecifico: string;
  tipoNomina: string;
  dependencia: string;
  direccionGeneral: string;
  estatus: string;
}

export interface TendenciaPeriodo {
  periodo: string;
  ingresos: number;
  egresos: number;
}

export interface DistribucionNomina {
  tipoNomina: string;
  total: number;
}

/** Una categoría del conteo dinámico (p. ej. «RRHH» → 320 personas). */
export interface ConteoReporteItem {
  etiqueta: string;
  total: number;
}

/**
 * Resultado agregado de un reporte gráfico: una sola dimensión agrupada.
 * `total` es el número de personas que cumplen los filtros (denominador del
 * porcentaje), no la cantidad de categorías.
 */
export interface ConteoReporte {
  dimension: string;
  items: ConteoReporteItem[];
  total: number;
  truncado: boolean;
}
