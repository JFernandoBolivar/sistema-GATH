/**
 * PDF del panel gráfico: portada con filtros, KPIs, gráfico principal en
 * barras, distribución por sexo y tabla de detalle. Se dibuja con jsPDF
 * (vectorial), sin capturas, para que el archivo sea nítido y liviano.
 */
import type { ConteoDatum } from "./chart-data";
import type { MarcaPdf } from "./marca-pdf";

const A4 = { ancho: 210, alto: 297 } as const;
const MARGEN = 14;
const ANCHO_UTIL = A4.ancho - MARGEN * 2;

const COLOR = {
  navy: [10, 42, 94] as [number, number, number],
  blue: [11, 74, 158] as [number, number, number],
  blueClaro: [30, 123, 196] as [number, number, number],
  dorado: [242, 183, 5] as [number, number, number],
  rojo: [179, 18, 43] as [number, number, number],
  gris: [100, 116, 139] as [number, number, number],
  grisClaro: [232, 240, 252] as [number, number, number],
  texto: [16, 26, 51] as [number, number, number],
  blanco: [255, 255, 255] as [number, number, number],
};

export interface ReportePdfDatos {
  /** Identidad visual configurada en el sistema (logos y cintillo). */
  marca: MarcaPdf;
  titulo: string;
  subtitulo: string;
  generadoEn: Date;
  filtros: { etiqueta: string; valor: string }[];
  kpis: { etiqueta: string; valor: string; detalle?: string }[];
  dimension: string;
  tipoGrafico: "barra" | "dona";
  datos: ConteoDatum[];
  sexo: ConteoDatum[];
  total: number;
}

function fechaLarga(fecha: Date): string {
  return fecha.toLocaleString("es-VE", { dateStyle: "long", timeStyle: "short" });
}

type Caja = { ancho: number; alto: number };

function formatoImagen(dataUrl: string): "PNG" | "JPEG" {
  return dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg")
    ? "JPEG"
    : "PNG";
}

async function medirImagen(dataUrl: string): Promise<Caja | null> {
  return new Promise((resolver) => {
    const imagen = new Image();
    imagen.onload = () =>
      resolver({ ancho: imagen.naturalWidth, alto: imagen.naturalHeight });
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
      // Membrete institucional: logos configurados, nombre, título y línea dorada.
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

    // Sin identidad configurada (o modo genérico): banda de color y título.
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
    if (y + alto > A4.alto - 20) nuevaPagina();
  };

  const tituloSeccion = (texto: string) => {
    asegurarEspacio(12);
    doc.setTextColor(...COLOR.navy);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(texto, MARGEN, y);
    doc.setDrawColor(...COLOR.grisClaro);
    doc.setLineWidth(0.4);
    doc.line(MARGEN, y + 2, A4.ancho - MARGEN, y + 2);
    y += 8;
    doc.setTextColor(...COLOR.texto);
  };

  encabezado();

  // ── Filtros aplicados ────────────────────────────────────────────────
  tituloSeccion("Filtros aplicados");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const textoFiltros =
    datos.filtros.length > 0
      ? datos.filtros.map((filtro) => `${filtro.etiqueta}: ${filtro.valor}`).join("  ·  ")
      : "Sin filtros: se incluye toda la plantilla.";
  const lineasFiltros = doc.splitTextToSize(textoFiltros, ANCHO_UTIL) as string[];
  doc.text(lineasFiltros, MARGEN, y);
  y += lineasFiltros.length * 4.5 + 4;

  // ── KPIs ─────────────────────────────────────────────────────────────
  const anchoKpi = (ANCHO_UTIL - 9) / 4;
  const altoKpi = 20;
  asegurarEspacio(altoKpi + 6);
  datos.kpis.forEach((kpi, indice) => {
    const x = MARGEN + indice * (anchoKpi + 3);
    doc.setFillColor(...COLOR.grisClaro);
    doc.roundedRect(x, y, anchoKpi, altoKpi, 2, 2, "F");
    doc.setFillColor(...COLOR.blue);
    doc.roundedRect(x, y, 1.4, altoKpi, 0.7, 0.7, "F");

    doc.setTextColor(...COLOR.gris);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text(kpi.etiqueta.toUpperCase(), x + 4, y + 5);

    doc.setTextColor(...COLOR.navy);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    const valor = doc.splitTextToSize(kpi.valor, anchoKpi - 6)[0] as string;
    doc.text(valor, x + 4, y + 12);

    if (kpi.detalle) {
      doc.setTextColor(...COLOR.gris);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      const detalle = doc.splitTextToSize(kpi.detalle, anchoKpi - 6)[0] as string;
      doc.text(detalle, x + 4, y + 17);
    }
  });
  y += altoKpi + 8;

  // ── Gráfico principal (barras horizontales) ──────────────────────────
  tituloSeccion(`Personas por ${datos.dimension}`);
  const barras = datos.datos.slice(0, 20);
  if (barras.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(...COLOR.gris);
    doc.text("Sin datos para los filtros seleccionados.", MARGEN, y);
    y += 6;
  } else {
    const maximo = Math.max(...barras.map((barra) => barra.total), 1);
    const altoFila = 7;
    asegurarEspacio(barras.length * altoFila + 4);
    const anchoEtiqueta = 62;
    const anchoValor = 20;
    const anchoBarra = ANCHO_UTIL - anchoEtiqueta - anchoValor - 4;

    barras.forEach((barra) => {
      if (y + altoFila > A4.alto - 20) nuevaPagina();
      const etiqueta = doc.splitTextToSize(barra.etiqueta, anchoEtiqueta - 2)[0] as string;

      doc.setTextColor(...COLOR.texto);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(etiqueta, MARGEN, y + 4.5);

      const xBarra = MARGEN + anchoEtiqueta;
      doc.setFillColor(...COLOR.grisClaro);
      doc.roundedRect(xBarra, y + 1, anchoBarra, 4, 1, 1, "F");
      doc.setFillColor(...COLOR.blue);
      doc.roundedRect(xBarra, y + 1, Math.max((barra.total / maximo) * anchoBarra, 0.8), 4, 1, 1, "F");

      doc.setTextColor(...COLOR.navy);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(
        `${barra.total.toLocaleString("es-VE")} · ${barra.porcentaje.toFixed(1)}%`,
        A4.ancho - MARGEN,
        y + 4.5,
        { align: "right" },
      );
      y += altoFila;
    });
  }
  y += 4;

  // ── Distribución por sexo ────────────────────────────────────────────
  tituloSeccion("Distribución por sexo");
  if (datos.sexo.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(...COLOR.gris);
    doc.text("Sin datos de sexo.", MARGEN, y);
    y += 8;
  } else {
    asegurarEspacio(18);
    const totalSexo = datos.sexo.reduce((suma, item) => suma + item.total, 0) || 1;
    let x = MARGEN;
    const anchoTotalBarra = ANCHO_UTIL;
    datos.sexo.forEach((item, indice) => {
      const ancho = (item.total / totalSexo) * anchoTotalBarra;
      const colores = [COLOR.blue, COLOR.blueClaro, COLOR.dorado, COLOR.rojo, COLOR.gris];
      doc.setFillColor(...(colores[indice % colores.length] as [number, number, number]));
      doc.rect(x, y, ancho, 6, "F");
      x += ancho;
    });
    y += 10;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    datos.sexo.forEach((item, indice) => {
      const colores = [COLOR.blue, COLOR.blueClaro, COLOR.dorado, COLOR.rojo, COLOR.gris];
      doc.setFillColor(...(colores[indice % colores.length] as [number, number, number]));
      doc.circle(MARGEN + 1.5, y - 1.5, 1.3, "F");
      doc.setTextColor(...COLOR.texto);
      doc.text(
        `${item.etiqueta}: ${item.total.toLocaleString("es-VE")} (${item.porcentaje.toFixed(1)}%)`,
        MARGEN + 5,
        y,
      );
      y += 5;
    });
  }
  y += 3;

  // ── Tabla de detalle ─────────────────────────────────────────────────
  tituloSeccion(`Detalle por ${datos.dimension}`);
  const altoFila = 6;
  const columnas = { categoria: MARGEN, personas: MARGEN + 120, porcentaje: A4.ancho - MARGEN };

  const dibujarCabeceraTabla = () => {
    doc.setFillColor(...COLOR.navy);
    doc.rect(MARGEN, y, ANCHO_UTIL, altoFila, "F");
    doc.setTextColor(...COLOR.blanco);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("Categoría", columnas.categoria + 2, y + 4);
    doc.text("Personas", columnas.personas, y + 4, { align: "right" });
    doc.text("%", columnas.porcentaje, y + 4, { align: "right" });
    y += altoFila;
  };

  dibujarCabeceraTabla();
  datos.datos.forEach((fila, indice) => {
    if (y + altoFila > A4.alto - 18) {
      nuevaPagina();
      dibujarCabeceraTabla();
    }
    if (indice % 2 === 0) {
      doc.setFillColor(248, 250, 253);
      doc.rect(MARGEN, y, ANCHO_UTIL, altoFila, "F");
    }
    doc.setTextColor(...COLOR.texto);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    const etiqueta = doc.splitTextToSize(fila.etiqueta, 112)[0] as string;
    doc.text(etiqueta, columnas.categoria + 2, y + 4);
    doc.text(fila.total.toLocaleString("es-VE"), columnas.personas, y + 4, { align: "right" });
    doc.text(`${fila.porcentaje.toFixed(1)}%`, columnas.porcentaje, y + 4, { align: "right" });
    y += altoFila;
  });

  doc.setFillColor(...COLOR.grisClaro);
  doc.rect(MARGEN, y, ANCHO_UTIL, altoFila, "F");
  doc.setTextColor(...COLOR.navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("Total", columnas.categoria + 2, y + 4);
  doc.text(datos.total.toLocaleString("es-VE"), columnas.personas, y + 4, { align: "right" });
  doc.text("100%", columnas.porcentaje, y + 4, { align: "right" });

  pieDePagina();

  const fecha = datos.generadoEn.toISOString().slice(0, 10);
  doc.save(`panel-grafico-${fecha}.pdf`);
}
