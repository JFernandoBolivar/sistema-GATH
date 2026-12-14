/** Utilidades puras de presentación del panel de jubilaciones. */
import type { JubilacionItem } from "../../domain/entities/jubilacion";

export function etiquetaEstado(estado: JubilacionItem["estado_elegibilidad"]): string {
  switch (estado) {
    case "ELEGIBLE":
      return "Elegible";
    case "PROXIMO":
      return "Próximo";
    case "DATOS_INCOMPLETOS":
      return "Datos incompletos";
    case "ANTECEDENTES_INCOMPLETOS":
      return "Antecedentes incompletos";
    default:
      return "Lejos";
  }
}

export function claseEstado(estado: JubilacionItem["estado_elegibilidad"]): string {
  switch (estado) {
    case "ELEGIBLE":
      return "border-emerald-300 bg-emerald-50 text-emerald-800";
    case "PROXIMO":
      return "border-amber-300 bg-amber-50 text-amber-800";
    case "DATOS_INCOMPLETOS":
    case "ANTECEDENTES_INCOMPLETOS":
      return "border-red-300 bg-red-50 text-red-800";
    default:
      return "border-slate-300 bg-slate-50 text-slate-700";
  }
}

export function etiquetaAlerta(estado: JubilacionItem["alerta_estado"]): string {
  if (estado === "ATENDIDA") return "Atendida";
  if (estado === "DESCARTADA") return "Descartada";
  return "Pendiente";
}

export function textoRestante(fila: JubilacionItem): string {
  if (fila.estado_elegibilidad === "ELEGIBLE") return "Cumple los requisitos";
  if (fila.meses_restantes === null) return "—";
  const meses = fila.meses_restantes;
  return meses === 1 ? "1 mes" : `${meses} meses`;
}

export function formatearFecha(fecha: string | null): string {
  if (!fecha) return "—";
  const valor = new Date(`${fecha}T00:00:00`);
  if (Number.isNaN(valor.getTime())) return fecha;
  return new Intl.DateTimeFormat("es-VE", { dateStyle: "medium" }).format(valor);
}
