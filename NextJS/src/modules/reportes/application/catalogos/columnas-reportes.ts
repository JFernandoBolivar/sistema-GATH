/**
 * Catálogo puro de columnas configurables de los PDFs de reportes.
 *
 * Espejo del catálogo backend (`apps/reportes/application/catalogos/
 * columnas_reporte.py`): mismas claves, etiquetas, anchos mínimos, columnas
 * por defecto y obligatorias. La UI lo usa para construir el selector y
 * validar antes de llamar al proxy; el backend sigue siendo la fuente
 * autoritativa y revalida cada petición.
 *
 * No contiene React ni acceso a red: es importable por componentes, esquemas
 * y pruebas.
 */

export const MAX_COLUMNAS_PDF = 11;
/** A4 horizontal (297 mm) menos los márgenes horizontales actuales (15+15 mm). */
export const ANCHO_UTIL_PDF_MM = 267;

export type CatalogoColumnas = "trabajadores" | "familiares" | "egresados" | "cargos";
export type GrupoColumnas =
  | "identificacion"
  | "cargo"
  | "estructura"
  | "persona"
  | "vivienda"
  | "familiar"
  | "trabajador"
  | "egreso";

export const ETIQUETAS_GRUPO_COLUMNAS: Record<GrupoColumnas, string> = {
  identificacion: "Identificación",
  cargo: "Cargo y nómina",
  estructura: "Estructura organizativa",
  persona: "Datos de la persona",
  vivienda: "Vivienda y residencia",
  familiar: "Datos del familiar",
  trabajador: "Datos del trabajador",
  egreso: "Egreso",
};

export interface DefinicionColumnaPdf {
  clave: string;
  etiqueta: string;
  anchoMinMm: number;
  grupo: GrupoColumnas;
  porDefecto?: boolean;
  obligatoria?: boolean;
  peso?: number;
}

const TRABAJADORES = [
  { clave: "#", etiqueta: "#", anchoMinMm: 7, grupo: "identificacion", porDefecto: true },
  {
    clave: "codigo",
    etiqueta: "Código",
    anchoMinMm: 16,
    grupo: "identificacion",
    porDefecto: true,
  },
  {
    clave: "cedula",
    etiqueta: "Cédula",
    anchoMinMm: 20,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "nombres",
    etiqueta: "Nombres",
    anchoMinMm: 24,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "apellidos",
    etiqueta: "Apellidos",
    anchoMinMm: 24,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "fecha_ingreso",
    etiqueta: "Fecha de ingreso",
    anchoMinMm: 19,
    grupo: "cargo",
    porDefecto: true,
  },
  { clave: "sexo", etiqueta: "Sexo", anchoMinMm: 10, grupo: "persona", porDefecto: true },
  {
    clave: "tipo_nomina",
    etiqueta: "Tipo de nómina",
    anchoMinMm: 24,
    grupo: "cargo",
    porDefecto: true,
  },
  { clave: "cargo", etiqueta: "Cargo", anchoMinMm: 32, grupo: "cargo", porDefecto: true },
  {
    clave: "organismo_adscrito",
    etiqueta: "Organismo adscrito",
    anchoMinMm: 30,
    grupo: "cargo",
    porDefecto: true,
  },
  { clave: "total_anos_apn", etiqueta: "Total años APN", anchoMinMm: 26, grupo: "cargo" },
  { clave: "tipo_personal", etiqueta: "Tipo de personal", anchoMinMm: 22, grupo: "cargo" },
  { clave: "cargo_especifico", etiqueta: "Cargo específico", anchoMinMm: 28, grupo: "cargo" },
  { clave: "grado", etiqueta: "Grado", anchoMinMm: 12, grupo: "cargo" },
  { clave: "estatus", etiqueta: "Estatus", anchoMinMm: 16, grupo: "cargo" },
  { clave: "dependencia", etiqueta: "Dependencia", anchoMinMm: 26, grupo: "estructura" },
  {
    clave: "direccion_general",
    etiqueta: "Dirección general",
    anchoMinMm: 28,
    grupo: "estructura",
  },
  { clave: "direccion_linea", etiqueta: "Dirección de línea", anchoMinMm: 28, grupo: "estructura" },
  { clave: "coordinacion", etiqueta: "Coordinación", anchoMinMm: 24, grupo: "estructura" },
  { clave: "fecha_nacimiento", etiqueta: "Fecha de nacimiento", anchoMinMm: 19, grupo: "persona" },
  { clave: "estado_civil", etiqueta: "Estado civil", anchoMinMm: 18, grupo: "persona" },
  { clave: "direccion_exacta", etiqueta: "Dirección exacta", anchoMinMm: 42, grupo: "vivienda" },
  {
    clave: "condicion_vivienda",
    etiqueta: "Condición de vivienda",
    anchoMinMm: 24,
    grupo: "vivienda",
  },
  {
    clave: "estado_residencia",
    etiqueta: "Estado de residencia",
    anchoMinMm: 20,
    grupo: "vivienda",
  },
  {
    clave: "municipio_residencia",
    etiqueta: "Municipio de residencia",
    anchoMinMm: 20,
    grupo: "vivienda",
  },
  {
    clave: "parroquia_residencia",
    etiqueta: "Parroquia de residencia",
    anchoMinMm: 20,
    grupo: "vivienda",
  },
  { clave: "pais_residencia", etiqueta: "País de residencia", anchoMinMm: 16, grupo: "vivienda" },
] satisfies readonly DefinicionColumnaPdf[];

const FAMILIARES = [
  { clave: "#", etiqueta: "#", anchoMinMm: 7, grupo: "identificacion", porDefecto: true },
  {
    clave: "cedula_empleado",
    etiqueta: "Cédula Empleado",
    anchoMinMm: 20,
    grupo: "trabajador",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "nombre_empleado",
    etiqueta: "Nombre Empleado",
    anchoMinMm: 34,
    grupo: "trabajador",
    porDefecto: true,
    obligatoria: true,
    peso: 34,
  },
  {
    clave: "cedula_familiar",
    etiqueta: "Cédula Familiar",
    anchoMinMm: 20,
    grupo: "familiar",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "nombre_familiar",
    etiqueta: "Nombre Familiar",
    anchoMinMm: 32,
    grupo: "familiar",
    porDefecto: true,
    obligatoria: true,
    peso: 32,
  },
  {
    clave: "parentesco",
    etiqueta: "Parentesco",
    anchoMinMm: 18,
    grupo: "familiar",
    porDefecto: true,
  },
  {
    clave: "fecha_nacimiento",
    etiqueta: "Fecha de nacimiento",
    anchoMinMm: 19,
    grupo: "familiar",
    porDefecto: true,
  },
  { clave: "sexo", etiqueta: "Sexo", anchoMinMm: 10, grupo: "familiar", porDefecto: true },
  { clave: "segundo_nombre", etiqueta: "Segundo nombre", anchoMinMm: 20, grupo: "familiar" },
  { clave: "segundo_apellido", etiqueta: "Segundo apellido", anchoMinMm: 20, grupo: "familiar" },
  { clave: "mismo_ente", etiqueta: "Mismo ente", anchoMinMm: 14, grupo: "familiar" },
  { clave: "heredero", etiqueta: "Heredero", anchoMinMm: 14, grupo: "familiar" },
  { clave: "orden_hijo", etiqueta: "Orden de hijo", anchoMinMm: 14, grupo: "familiar" },
  { clave: "sexo_empleado", etiqueta: "Sexo del empleado", anchoMinMm: 14, grupo: "trabajador" },
  {
    clave: "fecha_nacimiento_empleado",
    etiqueta: "Fecha de nacimiento del empleado",
    anchoMinMm: 20,
    grupo: "trabajador",
  },
  {
    clave: "estado_civil_empleado",
    etiqueta: "Estado civil del empleado",
    anchoMinMm: 18,
    grupo: "trabajador",
  },
  { clave: "tipo_nomina", etiqueta: "Tipo de nómina", anchoMinMm: 24, grupo: "trabajador" },
  { clave: "cargo", etiqueta: "Cargo", anchoMinMm: 30, grupo: "trabajador" },
  { clave: "dependencia", etiqueta: "Dependencia", anchoMinMm: 26, grupo: "trabajador" },
  {
    clave: "direccion_general",
    etiqueta: "Dirección general",
    anchoMinMm: 28,
    grupo: "trabajador",
  },
  { clave: "direccion_linea", etiqueta: "Dirección de línea", anchoMinMm: 28, grupo: "trabajador" },
  { clave: "coordinacion", etiqueta: "Coordinación", anchoMinMm: 24, grupo: "trabajador" },
  {
    clave: "organismo_adscrito",
    etiqueta: "Organismo adscrito",
    anchoMinMm: 28,
    grupo: "trabajador",
  },
  {
    clave: "direccion_exacta_empleado",
    etiqueta: "Dirección exacta (trabajador)",
    anchoMinMm: 42,
    grupo: "trabajador",
  },
  {
    clave: "condicion_vivienda_empleado",
    etiqueta: "Condición de vivienda (trabajador)",
    anchoMinMm: 24,
    grupo: "trabajador",
  },
  {
    clave: "estado_residencia_empleado",
    etiqueta: "Estado de residencia (trabajador)",
    anchoMinMm: 20,
    grupo: "trabajador",
  },
  {
    clave: "municipio_residencia_empleado",
    etiqueta: "Municipio de residencia (trabajador)",
    anchoMinMm: 20,
    grupo: "trabajador",
  },
  {
    clave: "parroquia_residencia_empleado",
    etiqueta: "Parroquia de residencia (trabajador)",
    anchoMinMm: 20,
    grupo: "trabajador",
  },
  {
    clave: "pais_residencia_empleado",
    etiqueta: "País de residencia (trabajador)",
    anchoMinMm: 16,
    grupo: "trabajador",
  },
] satisfies readonly DefinicionColumnaPdf[];

const EGRESADOS = [
  { clave: "#", etiqueta: "#", anchoMinMm: 7, grupo: "identificacion", porDefecto: true },
  {
    clave: "cedula",
    etiqueta: "Cédula",
    anchoMinMm: 20,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "nombres",
    etiqueta: "Nombres",
    anchoMinMm: 24,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "apellidos",
    etiqueta: "Apellidos",
    anchoMinMm: 24,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "tipo_pasivo",
    etiqueta: "Tipo de pasivo",
    anchoMinMm: 24,
    grupo: "egreso",
    porDefecto: true,
  },
  { clave: "pais", etiqueta: "País", anchoMinMm: 18, grupo: "vivienda", porDefecto: true },
  {
    clave: "fecha_egreso",
    etiqueta: "Fecha de egreso",
    anchoMinMm: 19,
    grupo: "egreso",
    porDefecto: true,
  },
  {
    clave: "contacto",
    etiqueta: "Contacto",
    anchoMinMm: 42,
    grupo: "egreso",
    porDefecto: true,
    peso: 42,
  },
  { clave: "motivo_egreso", etiqueta: "Motivo de egreso", anchoMinMm: 24, grupo: "egreso" },
  { clave: "fecha_ingreso", etiqueta: "Fecha de ingreso", anchoMinMm: 19, grupo: "egreso" },
  { clave: "ultimo_cargo", etiqueta: "Último cargo", anchoMinMm: 34, grupo: "egreso", peso: 34 },
  { clave: "cargo_especifico", etiqueta: "Cargo específico", anchoMinMm: 28, grupo: "egreso" },
  { clave: "grado", etiqueta: "Grado", anchoMinMm: 12, grupo: "egreso" },
  { clave: "tipo_nomina", etiqueta: "Tipo de nómina", anchoMinMm: 24, grupo: "egreso" },
  { clave: "organismo_adscrito", etiqueta: "Organismo adscrito", anchoMinMm: 28, grupo: "egreso" },
  { clave: "dependencia", etiqueta: "Dependencia", anchoMinMm: 26, grupo: "estructura" },
  {
    clave: "direccion_general",
    etiqueta: "Dirección general",
    anchoMinMm: 28,
    grupo: "estructura",
  },
  { clave: "direccion_linea", etiqueta: "Dirección de línea", anchoMinMm: 28, grupo: "estructura" },
  { clave: "coordinacion", etiqueta: "Coordinación", anchoMinMm: 24, grupo: "estructura" },
  { clave: "sexo", etiqueta: "Sexo", anchoMinMm: 10, grupo: "persona" },
  { clave: "fecha_nacimiento", etiqueta: "Fecha de nacimiento", anchoMinMm: 19, grupo: "persona" },
  { clave: "direccion_exacta", etiqueta: "Dirección exacta", anchoMinMm: 42, grupo: "vivienda" },
  {
    clave: "condicion_vivienda",
    etiqueta: "Condición de vivienda",
    anchoMinMm: 24,
    grupo: "vivienda",
  },
  {
    clave: "estado_residencia",
    etiqueta: "Estado de residencia",
    anchoMinMm: 20,
    grupo: "vivienda",
  },
  {
    clave: "municipio_residencia",
    etiqueta: "Municipio de residencia",
    anchoMinMm: 20,
    grupo: "vivienda",
  },
  {
    clave: "parroquia_residencia",
    etiqueta: "Parroquia de residencia",
    anchoMinMm: 20,
    grupo: "vivienda",
  },
] satisfies readonly DefinicionColumnaPdf[];

const CARGOS = [
  { clave: "#", etiqueta: "#", anchoMinMm: 7, grupo: "identificacion", porDefecto: true },
  { clave: "codigo", etiqueta: "Código", anchoMinMm: 16, grupo: "cargo", porDefecto: true },
  {
    clave: "cedula",
    etiqueta: "Cédula",
    anchoMinMm: 20,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  {
    clave: "empleado",
    etiqueta: "Empleado",
    anchoMinMm: 36,
    grupo: "identificacion",
    porDefecto: true,
    obligatoria: true,
  },
  { clave: "cargo", etiqueta: "Cargo", anchoMinMm: 32, grupo: "cargo", porDefecto: true },
  {
    clave: "cargo_especifico",
    etiqueta: "Cargo específico",
    anchoMinMm: 28,
    grupo: "cargo",
    porDefecto: true,
  },
  { clave: "grado", etiqueta: "Grado", anchoMinMm: 12, grupo: "cargo", porDefecto: true },
  {
    clave: "tipo_nomina",
    etiqueta: "Tipo de nómina",
    anchoMinMm: 24,
    grupo: "cargo",
    porDefecto: true,
  },
  {
    clave: "organismo_adscrito",
    etiqueta: "Organismo adscrito",
    anchoMinMm: 30,
    grupo: "cargo",
    porDefecto: true,
  },
  { clave: "estatus", etiqueta: "Estatus", anchoMinMm: 16, grupo: "cargo", porDefecto: true },
  { clave: "dependencia", etiqueta: "Dependencia", anchoMinMm: 26, grupo: "estructura" },
  {
    clave: "direccion_general",
    etiqueta: "Dirección general",
    anchoMinMm: 28,
    grupo: "estructura",
  },
  { clave: "direccion_linea", etiqueta: "Dirección de línea", anchoMinMm: 28, grupo: "estructura" },
  { clave: "coordinacion", etiqueta: "Coordinación", anchoMinMm: 24, grupo: "estructura" },
  { clave: "tipo_personal", etiqueta: "Tipo de personal", anchoMinMm: 20, grupo: "cargo" },
  { clave: "sexo", etiqueta: "Sexo", anchoMinMm: 10, grupo: "persona" },
  { clave: "fecha_nacimiento", etiqueta: "Fecha de nacimiento", anchoMinMm: 19, grupo: "persona" },
  { clave: "nombres", etiqueta: "Nombres", anchoMinMm: 24, grupo: "persona" },
  { clave: "apellidos", etiqueta: "Apellidos", anchoMinMm: 24, grupo: "persona" },
] satisfies readonly DefinicionColumnaPdf[];

const CATALOGOS: Record<CatalogoColumnas, readonly DefinicionColumnaPdf[]> = {
  trabajadores: TRABAJADORES,
  familiares: FAMILIARES,
  egresados: EGRESADOS,
  cargos: CARGOS,
};

const CATEGORIA_A_CATALOGO: Record<string, CatalogoColumnas> = {
  empleados: "trabajadores",
  pasivos: "egresados",
  egresados: "egresados",
  familiares: "familiares",
  "familiares-pasivos": "familiares",
  codigos: "cargos",
  asignaciones: "cargos",
};

export function catalogoDeCategoria(categoria: string): CatalogoColumnas | null {
  return CATEGORIA_A_CATALOGO[categoria] ?? null;
}

export function definicionesColumna(categoria: string): readonly DefinicionColumnaPdf[] {
  const catalogo = catalogoDeCategoria(categoria);
  return catalogo ? CATALOGOS[catalogo] : [];
}

export function columnasPorDefecto(categoria: string): string[] {
  return definicionesColumna(categoria)
    .filter((columna) => columna.porDefecto)
    .map((columna) => columna.clave);
}

export function columnasObligatorias(categoria: string): string[] {
  return definicionesColumna(categoria)
    .filter((columna) => columna.obligatoria)
    .map((columna) => columna.clave);
}

export function definicionColumna(
  categoria: string,
  clave: string,
): DefinicionColumnaPdf | undefined {
  return definicionesColumna(categoria).find((columna) => columna.clave === clave);
}

export type ResultadoValidacionColumnas =
  { ok: true; columnas: string[] } | { ok: false; error: string };

export function validarColumnasReporte(
  categoria: string,
  columnas: readonly string[],
): ResultadoValidacionColumnas {
  const definiciones = definicionesColumna(categoria);
  if (definiciones.length === 0) {
    return { ok: false, error: "Este reporte no tiene columnas configurables." };
  }
  if (columnas.length === 0) {
    return { ok: false, error: "Seleccione al menos una columna para generar el PDF." };
  }

  const vistas = new Set<string>();
  const duplicadas: string[] = [];
  for (const clave of columnas) {
    if (vistas.has(clave) && !duplicadas.includes(clave)) duplicadas.push(clave);
    vistas.add(clave);
  }
  if (duplicadas.length > 0) {
    return {
      ok: false,
      error: `No se permiten columnas duplicadas en el PDF: ${duplicadas.join(", ")}.`,
    };
  }

  const porClave = new Map(definiciones.map((d) => [d.clave, d]));
  const desconocidas = columnas.filter((clave) => !porClave.has(clave));
  if (desconocidas.length > 0) {
    return {
      ok: false,
      error: `Columnas no válidas para este reporte: ${desconocidas.join(", ")}.`,
    };
  }

  const faltantes = definiciones
    .filter((d) => d.obligatoria && !vistas.has(d.clave))
    .map((d) => d.clave);
  if (faltantes.length > 0) {
    return {
      ok: false,
      error:
        "El PDF debe incluir las columnas obligatorias de nombre y cédula: " +
        `${faltantes.join(", ")}.`,
    };
  }

  if (columnas.length > MAX_COLUMNAS_PDF) {
    return {
      ok: false,
      error: `El PDF admite como máximo ${MAX_COLUMNAS_PDF} columnas (seleccionó ${columnas.length}).`,
    };
  }

  const anchoMinimo = columnas.reduce(
    (total, clave) => total + (porClave.get(clave)?.anchoMinMm ?? 0),
    0,
  );
  if (anchoMinimo > ANCHO_UTIL_PDF_MM + 0.01) {
    return {
      ok: false,
      error:
        "La selección de columnas no cabe en el ancho del PDF (A4 horizontal). " +
        "Quite una columna ancha, por ejemplo Dirección exacta, o elija una más angosta.",
    };
  }

  return { ok: true, columnas: [...columnas] };
}

export function moverColumna(
  columnas: readonly string[],
  indice: number,
  direccion: -1 | 1,
): string[] {
  const destino = indice + direccion;
  if (indice < 0 || indice >= columnas.length || destino < 0 || destino >= columnas.length) {
    return [...columnas];
  }
  const copia = [...columnas];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return copia;
}

export function alternarColumna(
  categoria: string,
  columnas: readonly string[],
  clave: string,
  marcada: boolean,
): string[] {
  const definicion = definicionColumna(categoria, clave);
  if (!definicion) return [...columnas];
  if (marcada) {
    if (definicion.obligatoria || columnas.includes(clave)) return [...columnas];
    if (columnas.length >= MAX_COLUMNAS_PDF) return [...columnas];
    return [...columnas, clave];
  }
  if (definicion.obligatoria) return [...columnas];
  return columnas.filter((item) => item !== clave);
}
