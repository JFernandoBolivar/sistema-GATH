/**
 * Derivaciones puras del panel gráfico (regla R3: la capa `ui/` no reimplementa
 * lógica de negocio ni consulta datos; recibe el conteo ya agregado).
 */
import type { ReporteGraficoItemDTO } from "../../application/dtos/reporte-dto";

export interface ConteoDatum {
  etiqueta: string;
  total: number;
  porcentaje: number;
}

export interface DatosGrafico {
  /** Categorías visibles (Top N + «Otros» si aplica). */
  datos: ConteoDatum[];
  /** Total de categorías que devolvió el backend (antes del Top N). */
  totalCategorias: number;
  /** Categoría agregada cuando se recorta el Top N. */
  otros: ConteoDatum | null;
  /** Cantidad de categorías que quedaron fuera del Top N. */
  restantes: number;
  /** Categoría con más personas (para el KPI de mayor grupo). */
  mayor: ConteoDatum | null;
  /** Personas representadas en el gráfico. */
  totalPersonas: number;
}

const SIN_ESPECIFICAR = "Sin especificar";

/** Top de categorías que dibuja el gráfico de barras (tarjeta y PDF). */
export const TOP_BARRAS_GRAFICO = 12;
/** Top de categorías que dibuja la dona en pantalla. */
export const TOP_DONA_GRAFICO = 6;

function normalizarEtiqueta(etiqueta: string): string {
  const limpia = (etiqueta ?? "").trim();
  return limpia.length > 0 ? limpia : SIN_ESPECIFICAR;
}

function sumar(items: ReporteGraficoItemDTO[]): number {
  return items.reduce((acumulado, item) => acumulado + item.total, 0);
}

/**
 * Ordena, calcula porcentajes y aplica Top N.
 *
 * `total` es el denominador de personas que cumple los filtros (viene en los
 * metadatos del backend). Si llegara en 0, se usa la suma de categorías para no
 * dividir por cero.
 */
export function construirDatosGrafico(
  items: ReporteGraficoItemDTO[],
  total: number,
  top: number,
): DatosGrafico {
  const limpios = items
    .map((item) => ({
      etiqueta: normalizarEtiqueta(item.etiqueta),
      total: Number(item.total) || 0,
    }))
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total || a.etiqueta.localeCompare(b.etiqueta, "es"));

  const totalPersonas = total > 0 ? total : sumar(limpios);
  const totalCategorias = limpios.length;

  const recortar = top > 0 && limpios.length > top;
  const visibles = recortar ? limpios.slice(0, top) : limpios;
  const resto = recortar ? limpios.slice(top) : [];

  const conPorcentaje = (item: { etiqueta: string; total: number }): ConteoDatum => ({
    ...item,
    porcentaje: totalPersonas > 0 ? (item.total / totalPersonas) * 100 : 0,
  });

  const datos = visibles.map(conPorcentaje);
  const otros =
    resto.length > 0
      ? conPorcentaje({
          etiqueta: `Otros (${resto.length})`,
          total: resto.reduce((acumulado, item) => acumulado + item.total, 0),
        })
      : null;

  return {
    datos: otros ? [...datos, otros] : datos,
    totalCategorias,
    otros,
    restantes: resto.length,
    mayor: limpios.length > 0 ? conPorcentaje(limpios[0]) : null,
    totalPersonas,
  };
}

export function truncarEtiqueta(etiqueta: string, maximo = 28): string {
  if (etiqueta.length <= maximo) return etiqueta;
  return `${etiqueta.slice(0, maximo - 1)}…`;
}

const FORMATO_NUMERO = new Intl.NumberFormat("es-VE", { maximumFractionDigits: 0 });
const FORMATO_PORCENTAJE = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatearNumero(valor: number): string {
  return FORMATO_NUMERO.format(Number.isFinite(valor) ? valor : 0);
}

export function formatearPorcentaje(valor: number): string {
  return `${FORMATO_PORCENTAJE.format(Number.isFinite(valor) ? valor : 0)} %`;
}

/** Altura razonable para barras horizontales según la cantidad de categorías. */
export function alturaBarras(cantidad: number): number {
  return Math.max(280, Math.min(720, cantidad * 34 + 72));
}
