import { beforeEach, describe, expect, it, vi } from "vitest";

import { TOP_BARRAS_GRAFICO } from "./chart-data";
import { descargarReporteGraficosPdf } from "./reporte-pdf";

const estado = vi.hoisted(() => ({
  textos: [] as string[],
  paginas: 1,
  guardados: [] as string[],
}));

vi.mock("jspdf", () => {
  class JsPdfFalso {
    addImage() {}
    addPage() {
      estado.paginas += 1;
    }
    getNumberOfPages() {
      return estado.paginas;
    }
    line() {}
    rect() {}
    roundedRect() {}
    save(nombre: string) {
      estado.guardados.push(nombre);
    }
    setDrawColor() {}
    setFillColor() {}
    setFont() {}
    setFontSize() {}
    setLineWidth() {}
    setPage() {}
    setTextColor() {}
    splitTextToSize(texto: string | string[], ancho: number): string[] {
      const valor = Array.isArray(texto) ? texto.join(" ") : String(texto);
      const maximo = Math.max(8, Math.floor(ancho / 1.8));
      const lineas: string[] = [];
      for (let i = 0; i < valor.length; i += maximo) {
        lineas.push(valor.slice(i, i + maximo));
      }
      return lineas.length > 0 ? lineas : [""];
    }
    text(texto: string | string[]) {
      if (Array.isArray(texto)) estado.textos.push(...texto);
      else estado.textos.push(String(texto));
    }
  }
  return { jsPDF: JsPdfFalso };
});

function categorias(cantidad: number) {
  const datos = Array.from({ length: cantidad }, (_, indice) => ({
    etiqueta: `Cargo ${indice + 1}`,
    total: cantidad - indice,
  }));
  const totalPersonas = datos.reduce((suma, item) => suma + item.total, 0);
  return {
    totalPersonas,
    datos: datos.map((item) => ({
      ...item,
      porcentaje: (item.total / totalPersonas) * 100,
    })),
  };
}

describe("PDF del panel gráfico", () => {
  beforeEach(() => {
    estado.textos = [];
    estado.paginas = 1;
    estado.guardados = [];
  });

  it("incluye todas las categorías en la tabla, pagina y resume el gráfico con «Otros»", async () => {
    const { datos, totalPersonas } = categorias(53);
    await descargarReporteGraficosPdf({
      marca: {
        tipoCintillo: "GENERICO",
        nombreEmpresa: "CONATEL",
        colorFondo: null,
        logoPrincipal: null,
        logoSecundario: null,
        cintilloPie: null,
      },
      titulo: "Panel gráfico",
      subtitulo: "Personal activo",
      generadoEn: new Date("2026-12-21T12:00:00Z"),
      filtros: [],
      kpis: [],
      secciones: [{ titulo: "Cargos con más personal", datos }],
      total: totalPersonas,
      archivo: "panel-grafico",
    });

    expect(estado.guardados).toEqual(["panel-grafico-2026-12-21.pdf"]);
    expect(estado.paginas).toBeGreaterThan(1);

    const texto = estado.textos.join("");
    expect(texto).toContain("Cargo 1");
    expect(texto).toContain("Cargo 25");
    expect(texto).toContain("Cargo 26");
    expect(texto).toContain("Cargo 53");
    expect(texto).toContain("Otros (41)");
    expect(texto).toContain(
      `El gráfico muestra las ${TOP_BARRAS_GRAFICO} categorías con más personal y agrupa las 41 restantes en «Otros». La tabla siguiente incluye las 53 categorías.`,
    );
    expect(texto).not.toContain("Se muestran las 25 categorías principales");
    expect(texto).not.toContain("Se muestran las 12 categorías principales");
  });

  it("no agrega nota de «Otros» cuando todas las categorías caben en el gráfico", async () => {
    const { datos, totalPersonas } = categorias(8);
    await descargarReporteGraficosPdf({
      marca: {
        tipoCintillo: "GENERICO",
        nombreEmpresa: "CONATEL",
        colorFondo: null,
        logoPrincipal: null,
        logoSecundario: null,
        cintilloPie: null,
      },
      titulo: "Panel gráfico",
      subtitulo: "Personal activo",
      generadoEn: new Date("2026-12-21T12:00:00Z"),
      filtros: [],
      kpis: [],
      secciones: [{ titulo: "Cargos con más personal", datos }],
      total: totalPersonas,
    });

    const texto = estado.textos.join("");
    expect(texto).toContain("Cargo 8");
    expect(texto).not.toContain("Otros (");
    expect(texto).not.toContain("La tabla siguiente incluye");
  });
});
