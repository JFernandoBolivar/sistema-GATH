import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ParametrosPage } from "./parametros-page";
import type { ParametroDTO } from "../application/dtos/parametro-dto";
import { CLAVE_GENERAR_PUNTOS_CUENTA } from "../domain/value-objects/claves-parametros";

const parametrosMock: ParametroDTO[] = [
  {
    clave: "carnetizacion.mi_carnet_alcance",
    etiqueta: "Alcance de «Mi carnet» en Autogestión",
    descripcion: "Determina quiénes pueden ver su carnet.",
    grupo: "carnetizacion",
    tipo: "texto",
    valor: "nadie",
    defecto: "nadie",
    minimo: null,
    maximo: null,
    actualizadoPorId: null,
    actualizadoEn: null,
    opciones: [
      { valor: "nadie", etiqueta: "Nadie (apagado)" },
      { valor: "todos", etiqueta: "Todos" },
      { valor: "usuarios_especificos", etiqueta: "Usuarios específicos" },
    ],
  },
  {
    clave: "carnetizacion.mi_carnet_usuarios",
    etiqueta: "Cédulas autorizadas para «Mi carnet»",
    descripcion: "Cédulas cuando el alcance es «Usuarios específicos».",
    grupo: "carnetizacion",
    tipo: "texto",
    valor: "",
    defecto: "",
    minimo: null,
    maximo: null,
    actualizadoPorId: null,
    actualizadoEn: null,
    opciones: [],
    depende_de: {
      clave: "carnetizacion.mi_carnet_alcance",
      valor: "usuarios_especificos",
    },
  },
  {
    clave: "fe_de_vida.dias_recordatorio",
    etiqueta: "Días de recordatorio sugeridos",
    descripcion: "Días antes del cierre.",
    grupo: "fe_de_vida",
    tipo: "texto",
    valor: "30,15",
    defecto: "30,15,7",
    minimo: null,
    maximo: null,
    actualizadoPorId: null,
    actualizadoEn: null,
    opciones: [
      { valor: "30", etiqueta: "30 días antes" },
      { valor: "15", etiqueta: "15 días antes" },
      { valor: "7", etiqueta: "7 días antes" },
    ],
    seleccionMultiple: true,
  },
  {
    clave: "autogestion.activos_secciones",
    etiqueta: "Secciones habilitadas para trabajadores activos",
    descripcion: "Se configura en Autogestión.",
    grupo: "autogestion",
    tipo: "texto",
    valor: "identidad",
    defecto: "identidad",
    minimo: null,
    maximo: null,
    actualizadoPorId: null,
    actualizadoEn: null,
    opciones: [],
    seccion: "autogestion_condicion",
  },
  {
    clave: CLAVE_GENERAR_PUNTOS_CUENTA,
    etiqueta: "Generar puntos de cuenta",
    descripcion: "Genera automáticamente un punto de cuenta.",
    grupo: "puntocuenta",
    tipo: "booleano",
    valor: "true",
    defecto: "false",
    minimo: null,
    maximo: null,
    actualizadoPorId: null,
    actualizadoEn: null,
    opciones: [],
  },
];

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { permisos: ["configuracion.editar"] } },
    status: "authenticated",
  }),
}));

vi.mock("swr", () => ({
  default: () => ({
    data: parametrosMock,
    isLoading: false,
    mutate: vi.fn(),
  }),
}));

vi.mock("../infrastructure/actions/parametros-actions", () => ({
  listarParametrosAction: vi.fn(async () => parametrosMock),
  actualizarParametroAction: vi.fn(async () => ({ success: true })),
  historialParametroAction: vi.fn(async () => ({
    resultados: [
      {
        fecha: "2026-11-08T10:00:00Z",
        actorCedula: "V-12345678",
        valorPrevio: "",
        valorNuevo: "12345678",
        resultado: "SUCCESS",
        agregados: ["Juan Pérez (12345678)"],
        quitados: [],
      },
    ],
    total: 1,
    pagina: 1,
    tamano: 10,
    totalPaginas: 1,
  })),
  buscarTrabajadoresParametroAction: vi.fn(async () => []),
}));

vi.mock("../infrastructure/actions/restablecimiento-bloque-actions", () => ({
  calcularRestablecimientoBloqueAction: vi.fn(),
  ejecutarRestablecimientoBloqueAction: vi.fn(),
  estadoRestablecimientoBloqueAction: vi.fn(),
  descargarExcelRestablecimientoBloqueAction: vi.fn(),
}));

describe("ParametrosPage", () => {
  it("oculta el parámetro dependiente cuando el padre no coincide con el valor esperado", () => {
    render(<ParametrosPage />);
    // Con alcance = 'nadie', el parámetro dependiente mi_carnet_usuarios no debe verse
    expect(screen.queryByText("Cédulas autorizadas para «Mi carnet»")).not.toBeInTheDocument();
  });

  it("muestra los parámetros de lista como un resumen compacto que abre un diálogo, no como texto libre", () => {
    render(<ParametrosPage />);
    expect(screen.getByText("2 de 3 seleccionadas")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Elegir opciones/ })).toHaveAttribute(
      "aria-haspopup",
      "dialog",
    );
    expect(screen.queryByRole("button", { name: "30 días antes" })).toBeNull();
    expect(document.querySelector("#param-fe_de_vida\\.dias_recordatorio")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Elegir opciones/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "30 días antes" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "15 días antes" })).toBeInTheDocument();
  });

  it("no repite en Parámetros los ajustes que tienen pantalla propia", () => {
    render(<ParametrosPage />);
    expect(
      screen.queryByText("Secciones habilitadas para trabajadores activos"),
    ).not.toBeInTheDocument();
  });

  it("muestra el botón de punto de cuenta con enlace y estilo botón", () => {
    render(<ParametrosPage />);
    const linkBoton = screen.getByRole("link", {
      name: /Configurar movimientos y formato/i,
    });
    expect(linkBoton).toBeInTheDocument();
    expect(linkBoton).toHaveAttribute("href", "/documentos/plantillas?grupo=punto_cuenta");
  });

  it("abre el historial y muestra agregados", async () => {
    render(<ParametrosPage />);
    const botonesHistorial = screen.getAllByRole("button", { name: /Historial/i });
    fireEvent.click(botonesHistorial[0]);

    await waitFor(() => {
      expect(screen.getByText(/Historial de «/i)).toBeInTheDocument();
    });
  });
});
