/**
 * Formulario de la Ventana 1 (datos básicos del postulante). Espejo de
 * `domain/services/datos_ventana.py` del backend: las claves desconocidas se rechazan allí.
 */

export const OPCIONES_ESTADO_CIVIL = [
  "Soltero(a)",
  "Casado(a)",
  "Divorciado(a)",
  "Viudo(a)",
  "Unión estable de hecho",
] as const;

export const LIMITES_VENTANA1 = {
  nombres: 150,
  apellidos: 150,
  correo: 254,
} as const;

/** Campos que el backend exige para enviar la Ventana 1 (además de los nombres). */
export const CAMPOS_OBLIGATORIOS_ENVIO = ["fecha_nacimiento", "sexo"] as const;
export type CampoObligatorioEnvio = (typeof CAMPOS_OBLIGATORIOS_ENVIO)[number];

export const ETIQUETA_CAMPO: Record<string, string> = {
  nombres: "Nombres",
  apellidos: "Apellidos",
  fecha_nacimiento: "Fecha de nacimiento",
  sexo: "Sexo",
};

export type EstadoBloqueVentana1 = "OCULTO" | "OPCIONAL" | "OBLIGATORIO";
export type ConfigBloquesVentana1 = Partial<Record<
  "academico" | "experiencia" | "cv" | "disponibilidad" | "idiomas" | "certificaciones" | "referencias",
  EstadoBloqueVentana1
>>;

export interface BloquesVentana1Valores {
  academico: { nivel: string; titulo: string; institucion: string; anio: string };
  experiencia: { empresa: string; cargo: string; desde: string; hasta: string; funciones: string };
  cv: { url: string };
  disponibilidad: { fecha: string; modalidad: string; movilidad: string };
  /** Una línea por idioma: `Idioma | Nivel`. */
  idiomas: string;
  /** Una línea por certificación: `Nombre | Institución | Año`. */
  certificaciones: string;
  /** Una línea por referencia: `Nombre | Relación | Teléfono`. */
  referencias: string;
}

export const BLOQUES_VACIOS: BloquesVentana1Valores = {
  academico: { nivel: "", titulo: "", institucion: "", anio: "" },
  experiencia: { empresa: "", cargo: "", desde: "", hasta: "", funciones: "" },
  cv: { url: "" },
  disponibilidad: { fecha: "", modalidad: "", movilidad: "" },
  idiomas: "", certificaciones: "", referencias: "",
};

/** Valores del formulario (todo texto; vacío = no informado). */
export interface ValoresVentana1 {
  nombres: string;
  apellidos: string;
  correo: string;
  telefonoMovil: string;
  fechaNacimiento: string;
  sexo: "" | "M" | "F";
  nacionalidad: "" | "V" | "E";
  estadoCivil: string;
  telefonoAlterno: string;
  bloques: BloquesVentana1Valores;
}

export const VALORES_VACIOS: ValoresVentana1 = {
  nombres: "",
  apellidos: "",
  correo: "",
  telefonoMovil: "",
  fechaNacimiento: "",
  sexo: "",
  nacionalidad: "",
  estadoCivil: "",
  telefonoAlterno: "",
  bloques: {
    academico: { ...BLOQUES_VACIOS.academico },
    experiencia: { ...BLOQUES_VACIOS.experiencia },
    cv: { ...BLOQUES_VACIOS.cv },
    disponibilidad: { ...BLOQUES_VACIOS.disponibilidad },
    idiomas: "",
    certificaciones: "",
    referencias: "",
  },
};

/** Claves del backend (`datos_ventana1`) → campo del formulario, para marcar errores del servidor. */
export const CAMPO_FORMULARIO_POR_CLAVE: Record<string, string> = {
  nombres: "nombres",
  apellidos: "apellidos",
  correo: "correo",
  telefono_movil: "telefonoMovil",
  "datos_ventana1.fecha_nacimiento": "fechaNacimiento",
  "datos_ventana1.sexo": "sexo",
  "datos_ventana1.nacionalidad": "nacionalidad",
  "datos_ventana1.estado_civil": "estadoCivil",
  "datos_ventana1.telefono_alterno": "telefonoAlterno",
};

/** Campos que aún faltan para poder enviar (los obligatorios del backend y los nombres). */
export function camposFaltantesParaEnviar(valores: ValoresVentana1): string[] {
  const faltan: string[] = [];
  if (!valores.nombres.trim()) faltan.push("nombres");
  if (!valores.apellidos.trim()) faltan.push("apellidos");
  if (!valores.fechaNacimiento.trim()) faltan.push("fecha_nacimiento");
  if (!valores.sexo) faltan.push("sexo");
  return faltan;
}

export interface CuerpoBorrador {
  nombres: string;
  apellidos: string;
  correo: string;
  telefono_movil: string;
  datos_ventana1: Record<string, unknown>;
}

const recortado = (v: string) => v.trim().replace(/\s+/g, " ");

function lineas(valor: string): string[] {
  return valor.split("\n").map((l) => l.trim()).filter(Boolean);
}

function objeto(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function bloquesDesdeDatos(datos: Record<string, unknown>): BloquesVentana1Valores {
  const ac = objeto(datos.academico);
  const ex = objeto(datos.experiencia);
  const cv = objeto(datos.cv);
  const di = objeto(datos.disponibilidad);
  const idiomas = Array.isArray(datos.idiomas) ? datos.idiomas : [];
  const certificaciones = Array.isArray(datos.certificaciones) ? datos.certificaciones : [];
  const referencias = Array.isArray(datos.referencias) ? datos.referencias : [];
  return {
    academico: {
      nivel: aTexto(ac.nivel), titulo: aTexto(ac.titulo), institucion: aTexto(ac.institucion), anio: aTexto(ac.anio),
    },
    experiencia: {
      empresa: aTexto(ex.empresa), cargo: aTexto(ex.cargo), desde: aTexto(ex.desde), hasta: aTexto(ex.hasta),
      funciones: aTexto(ex.funciones),
    },
    cv: { url: aTexto(cv.url) },
    disponibilidad: {
      fecha: aTexto(di.fecha), modalidad: aTexto(di.modalidad), movilidad: aTexto(di.movilidad),
    },
    idiomas: idiomas.map((i) => `${aTexto(objeto(i).idioma)} | ${aTexto(objeto(i).nivel)}`.trim()).join("\n"),
    certificaciones: certificaciones.map((c) => {
      const o = objeto(c);
      return `${aTexto(o.nombre)} | ${aTexto(o.institucion)} | ${aTexto(o.anio)}`.trim();
    }).join("\n"),
    referencias: referencias.map((r) => {
      const o = objeto(r);
      return `${aTexto(o.nombre)} | ${aTexto(o.relacion)} | ${aTexto(o.telefono)}`.trim();
    }).join("\n"),
  };
}

function lineasAObjetos(valor: string, claves: readonly string[]): Record<string, string>[] {
  return lineas(valor).map((linea) => {
    const partes = linea.split("|").map((p) => p.trim());
    return Object.fromEntries(claves.map((c, i) => [c, partes[i] ?? ""]).filter(([, v]) => v));
  });
}

/**
 * Cuerpo del `PUT borrador/`. `datos_ventana1` REEMPLAZA lo guardado, así que se envía siempre
 * completo y sin claves vacías (un campo vacío equivale a no informado).
 */
export function construirCuerpoBorrador(valores: ValoresVentana1): CuerpoBorrador {
  const datos: Record<string, unknown> = {};
  const poner = (clave: string, valor: string) => {
    if (valor) datos[clave] = valor;
  };
  poner("fecha_nacimiento", valores.fechaNacimiento.trim());
  poner("sexo", valores.sexo);
  poner("nacionalidad", valores.nacionalidad);
  poner("estado_civil", recortado(valores.estadoCivil));
  poner("telefono_alterno", valores.telefonoAlterno.trim());

  const b = valores.bloques;
  const academico = { nivel: recortado(b.academico.nivel), titulo: recortado(b.academico.titulo), institucion: recortado(b.academico.institucion), anio: b.academico.anio.trim() };
  if (Object.values(academico).some(Boolean)) datos.academico = academico;
  const experiencia = { empresa: recortado(b.experiencia.empresa), cargo: recortado(b.experiencia.cargo), desde: b.experiencia.desde, hasta: b.experiencia.hasta, funciones: recortado(b.experiencia.funciones) };
  if (Object.values(experiencia).some(Boolean)) datos.experiencia = experiencia;
  if (b.cv.url.trim()) datos.cv = { url: b.cv.url.trim() };
  const disponibilidad = { fecha: b.disponibilidad.fecha, modalidad: recortado(b.disponibilidad.modalidad), movilidad: recortado(b.disponibilidad.movilidad) };
  if (Object.values(disponibilidad).some(Boolean)) datos.disponibilidad = disponibilidad;
  const idiomas = lineasAObjetos(b.idiomas, ["idioma", "nivel"]);
  if (idiomas.length) datos.idiomas = idiomas;
  const certificaciones = lineasAObjetos(b.certificaciones, ["nombre", "institucion", "anio"]);
  if (certificaciones.length) datos.certificaciones = certificaciones;
  const referencias = lineasAObjetos(b.referencias, ["nombre", "relacion", "telefono"]);
  if (referencias.length) datos.referencias = referencias;

  return {
    nombres: recortado(valores.nombres),
    apellidos: recortado(valores.apellidos),
    correo: valores.correo.trim(),
    telefono_movil: valores.telefonoMovil.trim(),
    datos_ventana1: datos,
  };
}

const aTexto = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** Bloques obligatorios que aún no tienen el mínimo requerido (espejo de `faltantes_bloques` del backend). */
export function faltantesBloques(valores: ValoresVentana1, config: ConfigBloquesVentana1 | undefined): string[] {
  const b = valores.bloques;
  const faltan: string[] = [];
  if (config?.academico === "OBLIGATORIO" && !(b.academico.nivel || b.academico.titulo)) faltan.push("Formación académica");
  if (config?.experiencia === "OBLIGATORIO" && !(b.experiencia.empresa && b.experiencia.cargo)) faltan.push("Experiencia laboral");
  if (config?.cv === "OBLIGATORIO" && !b.cv.url.trim()) faltan.push("Currículum (CV)");
  if (config?.disponibilidad === "OBLIGATORIO" && !(b.disponibilidad.fecha || b.disponibilidad.modalidad)) faltan.push("Disponibilidad");
  if (config?.idiomas === "OBLIGATORIO" && !lineas(b.idiomas).length) faltan.push("Idiomas");
  if (config?.certificaciones === "OBLIGATORIO" && !lineas(b.certificaciones).length) faltan.push("Certificaciones");
  if (config?.referencias === "OBLIGATORIO" && !lineas(b.referencias).length) faltan.push("Referencias");
  return faltan;
}

/** Valores iniciales del formulario a partir de lo que ya hay guardado en el expediente. */
export function valoresDesdeExpediente(
  postulante: { nombres: string; apellidos: string; correo: string; telefonoMovil: string },
  datos: Record<string, unknown>,
): ValoresVentana1 {
  const sexo = aTexto(datos.sexo);
  const nacionalidad = aTexto(datos.nacionalidad);
  return {
    nombres: postulante.nombres,
    apellidos: postulante.apellidos,
    correo: postulante.correo,
    telefonoMovil: postulante.telefonoMovil,
    fechaNacimiento: aTexto(datos.fecha_nacimiento),
    sexo: sexo === "M" || sexo === "F" ? sexo : "",
    nacionalidad: nacionalidad === "V" || nacionalidad === "E" ? nacionalidad : "",
    estadoCivil: aTexto(datos.estado_civil),
    telefonoAlterno: aTexto(datos.telefono_alterno),
    bloques: bloquesDesdeDatos(datos),
  };
}
