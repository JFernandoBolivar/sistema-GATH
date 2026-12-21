/**
 * PDF del panel gráfico por secciones: identidad configurada, filtros, KPIs y,
 * por cada tarjeta, su gráfico de barras y la tabla de detalle. Se dibuja con
 * jsPDF (vectorial) para que sea nítido y liviano.
 */
import { construirDatosGrafico, TOP_BARRAS_GRAFICO, type ConteoDatum } from "./chart-data";
import type { MarcaPdf } from "./marca-pdf";

const A4 = { ancho: 210, alto: 297 } as const;
const MARGEN = 14;
const ANCHO_UTIL = A4.ancho - MARGEN * 2;

const COLOR = {
  navy: [10, 42, 94] as [number, number, number],
  blue: [11, 74, 158] as [number, number, number],
  dorado: [242, 183, 5] as [number, number, number],
  gris: [100, 116, 139] as [number, number, number],
  grisClaro: [232, 240, 252] as [number, number, number],
  texto: [16, 26, 51] as [number, number, number],
  blanco: [255, 255, 255] as [number, number, number],
};

export interface KpiPdf {
  etiqueta: string;
  valor: string;
  detalle?: string;
}

export interface SeccionPdf {
  titulo: string;
  datos: ConteoDatum[];
}

export interface ReportePdfDatos {
  marca: MarcaPdf;
  titulo: string;
  subtitulo: string;
  generadoEn: Date;
  filtros: { etiqueta: string; valor: string }[];
  kpis: KpiPdf[];
  secciones: SeccionPdf[];
  total: number;
  /** Nombre base del archivo (sin fecha). */
  archivo?: string;
}

type Caja = { ancho: number; alto: number };

function fechaLarga(fecha: Date): string {
  return fecha.toLocaleString("es-VE", { dateStyle: "long", timeStyle: "short" });
}

function formatoImagen(dataUrl: string): "PNG" | "JPEG" {
  return dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg")
    ? "JPEG"
    : "PNG";
}

async function medirImagen(dataUrl: string): Promise<Caja | null> {
  return new Promise((resolver) => {
    const imagen = new Image();
    imagen.onload = () => resolver({ ancho: imagen.naturalWidth, alto: imagen.naturalHeight });
    imagen.onerror = () => resolver(null);
    imagen.src = dataUrl;
  });
}

function encajar(medidas: Caja, maxAncho: number, maxAlto: number): Caja {
  const escala = Math.min(maxAncho / medidas.ancho, maxAlto / medidas.alto);
  return { ancho: medidas.ancho * escala, alto: medidas.alto * escala };
}

function colorHex(
  valor: string | null | undefined,
  porDefecto: [number, number, number],
): [number, number, number] {
  if (!valor) return porDefecto;
  const limpio = valor.replace("#", "").slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(limpio)) return porDefecto;
  return [
    Number.parseInt(limpio.slice(0, 2), 16),
    Number.parseInt(limpio.slice(2, 4), 16),
    Number.parseInt(limpio.slice(4, 6), 16),
  ];
}

export async function descargarReporteGraficosPdf(datos: ReportePdfDatos): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

  let y = 0;

  const medidasLogoPrincipal = datos.marca.logoPrincipal
    ? await medirImagen(datos.marca.logoPrincipal)
    : null;
  const medidasLogoSecundario = datos.marca.logoSecundario
    ? await medirImagen(datos.marca.logoSecundario)
    : null;
  const usaIdentidadConfigurada =
    datos.marca.tipoCintillo === "FIJO" && Boolean(medidasLogoPrincipal || medidasLogoSecundario);
  const colorBanda = colorHex(datos.marca.colorFondo, COLOR.navy);

  const encabezado = () => {
    if (usaIdentidadConfigurada) {
      if (datos.marca.logoPrincipal && medidasLogoPrincipal) {
        const caja = encajar(medidasLogoPrincipal, 52, 15);
        try {
          doc.addImage(
            datos.marca.logoPrincipal,
            formatoImagen(datos.marca.logoPrincipal),
            MARGEN,
            9,
            caja.ancho,
            caja.alto,
          );
        } catch {
          // Imagen ilegible: se omite sin bloquear el reporte.
        }
      }
      if (datos.marca.logoSecundario && medidasLogoSecundario) {
        const caja = encajar(medidasLogoSecundario, 28, 16);
        try {
          doc.addImage(
            datos.marca.logoSecundario,
            formatoImagen(datos.marca.logoSecundario),
            A4.ancho - MARGEN - caja.ancho,
            8,
            caja.ancho,
            caja.alto,
          );
        } catch {
          // Imagen ilegible: se omite sin bloquear el reporte.
        }
      }

      const nombre = (datos.marca.nombreEmpresa ?? "").toUpperCase();
      if (nombre) {
        doc.setTextColor(...COLOR.navy);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        const lineas = doc.splitTextToSize(nombre, ANCHO_UTIL - 120) as string[];
        doc.text(lineas, A4.ancho / 2, 12, { align: "center" });
      }

      doc.setTextColor(...COLOR.navy);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text(datos.titulo, MARGEN, 32);

      doc.setTextColor(...COLOR.gris);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(fechaLarga(datos.generadoEn), A4.ancho - MARGEN, 32, { align: "right" });

      doc.setFillColor(...COLOR.dorado);
      doc.rect(0, 37, A4.ancho, 1.4, "F");

      doc.setFontSize(8.5);
      doc.text(datos.subtitulo, MARGEN, 43);

      doc.setTextColor(...COLOR.texto);
      y = 49;
      return;
    }

    doc.setFillColor(...colorBanda);
    doc.rect(0, 0, A4.ancho, 30, "F");
    doc.setFillColor(...COLOR.dorado);
    doc.rect(0, 30, A4.ancho, 1.6, "F");

    doc.setTextColor(...COLOR.blanco);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text(datos.titulo, MARGEN, 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(datos.subtitulo, MARGEN, 20);

    doc.setFontSize(8);
    doc.text(datos.marca.nombreEmpresa ?? "GATH", A4.ancho - MARGEN, 11, { align: "right" });
    doc.text(fechaLarga(datos.generadoEn), A4.ancho - MARGEN, 16, { align: "right" });

    doc.setTextColor(...COLOR.texto);
    y = 40;
  };

  const pieDePagina = () => {
    const totalPaginas = doc.getNumberOfPages();
    for (let pagina = 1; pagina <= totalPaginas; pagina++) {
      doc.setPage(pagina);
      if (usaIdentidadConfigurada && datos.marca.cintilloPie) {
        try {
          doc.addImage(
            datos.marca.cintilloPie,
            formatoImagen(datos.marca.cintilloPie),
            0,
            A4.alto - 15,
            A4.ancho,
            15,
          );
        } catch {
          // Cintillo ilegible: queda el pie de texto.
        }
        doc.setTextColor(...COLOR.gris);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.text(`Página ${pagina} de ${totalPaginas}`, A4.ancho / 2, A4.alto - 17, {
          align: "center",
        });
        continue;
      }

      doc.setDrawColor(...COLOR.grisClaro);
      doc.setLineWidth(0.3);
      doc.line(MARGEN, A4.alto - 12, A4.ancho - MARGEN, A4.alto - 12);
      doc.setTextColor(...COLOR.gris);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text("Panel gráfico · GATH", MARGEN, A4.alto - 7);
      doc.text(`Página ${pagina} de ${totalPaginas}`, A4.ancho - MARGEN, A4.alto - 7, {
        align: "right",
      });
    }
  };

  const nuevaPagina = () => {
    doc.addPage();
    encabezado();
  };

  const asegurarEspacio = (alto: number) => {
    if (y + alto > A4.alto - 22) nuevaPagina();
  };

  const tituloSeccion = (texto: string) => {
    asegurarEspacio(15);
    doc.setTextColor(...COLOR.navy);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    const lineas = doc.splitTextToSize(texto, ANCHO_UTIL) as string[];
    doc.text(lineas, MARGEN, y);
    y += lineas.length * 5 + 2.2;
    doc.setDrawColor(...COLOR.grisClaro);
    doc.setLineWidth(0.4);
    doc.line(MARGEN, y, A4.ancho - MARGEN, y);
    y += 5.2;
    doc.setTextColor(...COLOR.texto);
  };

  const dibujarBarras = (datos: ConteoDatum[], totalPersonas: number) => {
    if (datos.length === 0) {
      doc.setFontSize(9);
      doc.setTextColor(...COLOR.gris);
      doc.text("Sin datos para los filtros seleccionados.", MARGEN, y);
      y += 6;
      return;
    }
    // Resumen visual: Top 12 + «Otros»; la tabla inferior conserva todas las categorías.
    const resumen = construirDatosGrafico(
      datos.map(({ etiqueta, total }) => ({ etiqueta, total })),
      totalPersonas,
      TOP_BARRAS_GRAFICO,
    );
    const visibles = resumen.datos;
    const mostradas = resumen.totalCategorias - resumen.restantes;
    const maximo = Math.max(...visibles.map((barra) => barra.total), 1);
    const altoFila = 7.2;
    const anchoEtiqueta = 62;
    const anchoValor = 24;
    const anchoBarra = ANCHO_UTIL - anchoEtiqueta - anchoValor - 4;

    visibles.forEach((barra) => {
      if (y + altoFila > A4.alto - 22) nuevaPagina();
      const lineasEtiqueta = doc.splitTextToSize(barra.etiqueta, anchoEtiqueta - 2) as string[];
      const etiqueta =
        lineasEtiqueta.length > 1
          ? `${(lineasEtiqueta[0] ?? "").slice(0, -1)}…`
          : (lineasEtiqueta[0] ?? "");
      doc.setTextColor(...COLOR.texto);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.text(etiqueta, MARGEN, y + 4.7);

      const xBarra = MARGEN + anchoEtiqueta;
      doc.setFillColor(...COLOR.grisClaro);
      doc.roundedRect(xBarra, y + 1.2, anchoBarra, 3.8, 0.9, 0.9, "F");
      doc.setFillColor(...COLOR.blue);
      doc.roundedRect(
        xBarra,
        y + 1.2,
        Math.max((barra.total / maximo) * anchoBarra, 0.8),
        3.8,
        0.9,
        0.9,
        "F",
      );

      doc.setTextColor(...COLOR.navy);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(
        `${barra.total.toLocaleString("es-VE")} · ${barra.porcentaje.toFixed(1)}%`,
        A4.ancho - MARGEN,
        y + 4.7,
        { align: "right" },
      );
      y += altoFila;
    });

    if (resumen.restantes > 0) {
      doc.setTextColor(...COLOR.gris);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      const nota = doc.splitTextToSize(
        `El gráfico muestra las ${mostradas} categorías con más personal y agrupa las ${resumen.restantes} restantes en «Otros». La tabla siguiente incluye las ${resumen.totalCategorias} categorías.`,
        ANCHO_UTIL,
      ) as string[];
      doc.text(nota, MARGEN, y + 3.2);
      y += nota.length * 3.9 + 3;
    }
    y += 3;
  };

  const dibujarTabla = (datos: ConteoDatum[]) => {
    if (datos.length === 0) return;
    const altoCabecera = 6.8;
    const columnas = { categoria: MARGEN, personas: MARGEN + 120, porcentaje: A4.ancho - MARGEN };

    const cabecera = () => {
      doc.setFillColor(...COLOR.navy);
      doc.rect(MARGEN, y, ANCHO_UTIL, altoCabecera, "F");
      doc.setTextColor(...COLOR.blanco);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text("Categoría", columnas.categoria + 2, y + 4.6);
      doc.text("Personas", columnas.personas, y + 4.6, { align: "right" });
      doc.text("%", columnas.porcentaje, y + 4.6, { align: "right" });
      y += altoCabecera;
    };

    asegurarEspacio(altoCabecera * 3);
    cabecera();
    datos.forEach((fila, indice) => {
      const lineasEtiqueta = doc.splitTextToSize(fila.etiqueta, 112) as string[];
      const altoFila = Math.max(6.8, lineasEtiqueta.length * 3.4 + 2.8);
      if (y + altoFila > A4.alto - 20) {
        nuevaPagina();
        cabecera();
      }
      if (indice % 2 === 0) {
        doc.setFillColor(248, 250, 253);
        doc.rect(MARGEN, y, ANCHO_UTIL, altoFila, "F");
      }
      doc.setTextColor(...COLOR.texto);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(lineasEtiqueta, columnas.categoria + 2, y + 4.6);
      doc.text(fila.total.toLocaleString("es-VE"), columnas.personas, y + 4.6, { align: "right" });
      doc.text(`${fila.porcentaje.toFixed(1)}%`, columnas.porcentaje, y + 4.6, {
        align: "right",
      });
      y += altoFila;
    });
    y += 3;
  };

  encabezado();

  // Filtros aplicados
  tituloSeccion("Filtros aplicados");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const textoFiltros =
    datos.filtros.length > 0
      ? datos.filtros.map((filtro) => `${filtro.etiqueta}: ${filtro.valor}`).join("  ·  ")
      : "Sin filtros: se incluye toda la plantilla.";
  const lineasFiltros = doc.splitTextToSize(textoFiltros, ANCHO_UTIL) as string[];
  doc.text(lineasFiltros, MARGEN, y);
  y += lineasFiltros.length * 4.6 + 4;

  // KPIs
  if (datos.kpis.length > 0) {
    const anchoKpi = (ANCHO_UTIL - 9) / 4;
    const altoKpi = 21;
    asegurarEspacio(altoKpi + 6);
    datos.kpis.slice(0, 4).forEach((kpi, indice) => {
      const x = MARGEN + indice * (anchoKpi + 3);
      doc.setFillColor(...COLOR.grisClaro);
      doc.roundedRect(x, y, anchoKpi, altoKpi, 2, 2, "F");
      doc.setFillColor(...COLOR.blue);
      doc.roundedRect(x, y, 1.4, altoKpi, 0.7, 0.7, "F");

      doc.setTextColor(...COLOR.gris);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.2);
      doc.text(kpi.etiqueta.toUpperCase(), x + 4, y + 5.2);

      doc.setTextColor(...COLOR.navy);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12.5);
      const valor = doc.splitTextToSize(kpi.valor, anchoKpi - 6)[0] as string;
      doc.text(valor, x + 4, y + 12.6);

      if (kpi.detalle) {
        doc.setTextColor(...COLOR.gris);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        const detalle = doc.splitTextToSize(kpi.detalle, anchoKpi - 6)[0] as string;
        doc.text(detalle, x + 4, y + 18);
      }
    });
    y += altoKpi + 7;
  }

  // Secciones: gráfico + tabla
  datos.secciones.forEach((seccion) => {
    tituloSeccion(seccion.titulo);
    dibujarBarras(seccion.datos, datos.total);
    dibujarTabla(seccion.datos);
  });

  pieDePagina();

  const fecha = datos.generadoEn.toISOString().slice(0, 10);
  const archivo = datos.archivo ?? "panel-grafico";
  doc.save(`${archivo}-${fecha}.pdf`);
}
