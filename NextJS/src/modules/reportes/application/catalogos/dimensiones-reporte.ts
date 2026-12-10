/**
 * Dimensiones del panel gráfico de reportes.
 *
 * Espejo de las claves de agrupación del registro de campos del backend
 * (`ReportFieldRegistry`, categoría `empleados`): aquí solo viven las que el
 * backend ya acepta hoy en `tipo_reporte=conteo`. Las dimensiones derivadas
 * (edad, años APN, periodos) se incorporan en la fase 2, cuando el backend
 * las anote antes de agrupar.
 *
 * El catálogo es puro (sin React ni ORM) para que lo compartan la capa UI, el
 * schema de validación y la Server Action sin duplicar la lista.
 */

export const CLAVES_DIMENSION = [
  "dependencia",
  "direccion_general",
  "direccion_linea",
  "coordinacion",
  "cargo",
  "cargo_especifico",
  "grado",
  "tipo_nomina",
  "estatus",
  "sexo",
  "estado_civil",
  "nivel_academico",
  "carrera",
  "mencion",
  "grupo_sanguineo",
  "discapacidades",
  "patologias",
  "talla_camisa",
  "talla_pantalon",
  "talla_zapatos",
  "region",
  "estado",
  "municipio",
  "condicion_vivienda",
  "pais",
] as const;

export type ClaveDimension = (typeof CLAVES_DIMENSION)[number];

export type TipoGrafico = "barra" | "dona";

export type GrupoDimension =
  | "estructura"
  | "cargo"
  | "persona"
  | "formacion"
  | "salud"
  | "vivienda"
  | "dotacion";

export interface DimensionReporte {
  clave: ClaveDimension;
  etiqueta: string;
  grupo: GrupoDimension;
  /** Gráficos que tienen sentido para la cardinalidad típica del campo. */
  graficos: TipoGrafico[];
  /** Gráfico con el que abre el panel al elegir la dimensión. */
  graficoPorDefecto: TipoGrafico;
}

export const ETIQUETAS_GRUPO: Record<GrupoDimension, string> = {
  estructura: "Estructura organizativa",
  cargo: "Cargo y nómina",
  persona: "Datos de la persona",
  formacion: "Formación académica",
  salud: "Salud",
  vivienda: "Vivienda y ubicación",
  dotacion: "Dotación",
};

export const DIMENSIONES_REPORTE: readonly DimensionReporte[] = [
  {
    clave: "dependencia",
    etiqueta: "Dependencia",
    grupo: "estructura",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "direccion_general",
    etiqueta: "Dirección general",
    grupo: "estructura",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "direccion_linea",
    etiqueta: "Dirección de línea",
    grupo: "estructura",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "coordinacion",
    etiqueta: "Coordinación",
    grupo: "estructura",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "cargo",
    etiqueta: "Cargo",
    grupo: "cargo",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "cargo_especifico",
    etiqueta: "Cargo específico",
    grupo: "cargo",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "grado",
    etiqueta: "Grado",
    grupo: "cargo",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "tipo_nomina",
    etiqueta: "Tipo de nómina",
    grupo: "cargo",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
  {
    clave: "estatus",
    etiqueta: "Estatus",
    grupo: "cargo",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
  {
    clave: "sexo",
    etiqueta: "Sexo",
    grupo: "persona",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
  {
    clave: "estado_civil",
    etiqueta: "Estado civil",
    grupo: "persona",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
  {
    clave: "nivel_academico",
    etiqueta: "Nivel académico",
    grupo: "formacion",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "carrera",
    etiqueta: "Carrera",
    grupo: "formacion",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "mencion",
    etiqueta: "Mención",
    grupo: "formacion",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "grupo_sanguineo",
    etiqueta: "Grupo sanguíneo",
    grupo: "salud",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
  {
    clave: "discapacidades",
    etiqueta: "Discapacidad",
    grupo: "salud",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
  {
    clave: "patologias",
    etiqueta: "Patología",
    grupo: "salud",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "talla_camisa",
    etiqueta: "Talla de camisa",
    grupo: "dotacion",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "talla_pantalon",
    etiqueta: "Talla de pantalón",
    grupo: "dotacion",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "talla_zapatos",
    etiqueta: "Talla de zapatos",
    grupo: "dotacion",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "region",
    etiqueta: "Región",
    grupo: "vivienda",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "estado",
    etiqueta: "Estado",
    grupo: "vivienda",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "municipio",
    etiqueta: "Municipio",
    grupo: "vivienda",
    graficos: ["barra", "dona"],
    graficoPorDefecto: "barra",
  },
  {
    clave: "condicion_vivienda",
    etiqueta: "Condición de vivienda",
    grupo: "vivienda",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
  {
    clave: "pais",
    etiqueta: "País",
    grupo: "vivienda",
    graficos: ["dona", "barra"],
    graficoPorDefecto: "dona",
  },
];

export function dimensionPorClave(clave: string): DimensionReporte | undefined {
  return DIMENSIONES_REPORTE.find((dimension) => dimension.clave === clave);
}

/** El catálogo es el mismo para activos y pasivos hoy; el parámetro deja la puerta abierta. */
export function dimensionesDisponibles(
  _condicion: "activo" | "pasivo",
): readonly DimensionReporte[] {
  return DIMENSIONES_REPORTE;
}
