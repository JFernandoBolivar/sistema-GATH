import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConfiguracionVisualPage from "./configuracion-visual-page";
import type { ConfiguracionVisualDTO } from "../application/dtos/configuracion-visual-dto";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const mockGetConfig = vi.fn();
const mockActualizarConfig = vi.fn();

vi.mock("../infrastructure/actions/configuracion-actions", () => ({
  getConfiguracionVisualAction: () => mockGetConfig(),
  actualizarConfiguracionVisualAction: (datos: unknown) => mockActualizarConfig(datos),
  subirLogoConfiguracionAction: vi.fn(),
  restablecerLogoConfiguracionAction: vi.fn(),
  listarVersionesImagenAction: vi.fn().mockResolvedValue([]),
  restaurarVersionImagenAction: vi.fn(),
}));

const configMock: ConfiguracionVisualDTO = {
  id: 1,
  tipoCintillo: "FIJO",
  nombreEmpresa: "Comisión Nacional de Telecomunicaciones",
  logoPrincipalClave: "logos/logo1.png",
  logoPrincipalUrl: "/api/logos/logo1.png",
  logoPrincipalPredeterminadoUrl: "/api/logos/logo1-default.png",
  logoSecundarioClave: "logos/logo2.png",
  logoSecundarioUrl: "/api/logos/logo2.png",
  logoSecundarioPredeterminadoUrl: "/api/logos/logo2-default.png",
  cintilloPieClave: "cintillos/pie.png",
  cintilloPieUrl: "/api/cintillos/pie.png",
  cintilloPiePredeterminadoUrl: "/api/cintillos/pie-default.png",
  colorFondo: "#1E3A8A",
  actualizadoPorId: 1,
  actualizadoEn: "2026-11-05T12:00:00Z",
  textosWeb: {
    nombre_aplicacion: "GATH",
    nombre_institucion: "CONATEL",
    titulo_cabecera: "Gestión Administrativa de Talento Humano - GATH",
    subtitulo_cabecera: "Gestiona y Visualiza la Información de los Trabajadores en Conatel",
    titulo_bienvenida: "Bienvenid@ a GATH",
    texto_bienvenida: "Gestión y Visualización de la Información de los Trabajadores de CONATEL",
    titulo_dashboard: "Sistema de Información Integral",
    subtitulo_dashboard: "Seleccione un módulo para acceder a sus funciones",
    titulo_navegador: "GATH - Gestión Administrativa de Talento Humano",
    descripcion_navegador: "Portal de gestión administrativa de talento humano de CONATEL.",
    titulo_login: "Inicia Sesión Con Tus Credenciales",
    modulo_admin_nombre: "Administración del sistema",
    modulo_admin_descripcion: "Usuarios, roles, permisos y configuración del sistema.",
    modulo_admin_alt: "Administración del sistema",
    modulo_trabajadores_nombre: "Gestión de Trabajadores",
    modulo_trabajadores_descripcion: "Trabajadores, cargos, movimientos, reportes e ingreso de personal.",
    modulo_trabajadores_alt: "Gestión de trabajadores",
    modulo_carnetizacion_nombre: "Carnetización",
    modulo_carnetizacion_descripcion: "Emisión, plantillas y gestión de los carnets del personal.",
    modulo_carnetizacion_alt: "Sistema de carnetización",
    modulo_autogestion_nombre: "Autogestión",
    modulo_autogestion_descripcion: "Tus datos, solicitudes de actualización, carnet y constancias.",
    modulo_autogestion_alt: "Autogestión de personal",
  },
  logoSistemaClave: null, logoSistemaUrl: null,
  logoLoginClave: null, logoLoginUrl: null,
  fondoLoginClave: null, fondoLoginUrl: null,
  fondoDashboardClave: null, fondoDashboardUrl: null,
  faviconClave: null, faviconUrl: null,
  moduloAdminClave: null, moduloAdminUrl: null,
  moduloTrabajadoresClave: null, moduloTrabajadoresUrl: null,
  moduloCarnetizacionClave: null, moduloCarnetizacionUrl: null,
  moduloAutogestionClave: null, moduloAutogestionUrl: null,
};

describe("ConfiguracionVisualPage — Identidad Visual del Sistema", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetConfig.mockResolvedValue(configMock);
    mockActualizarConfig.mockResolvedValue(configMock);
  });

  it("abre en la pestaña Sistema con los textos visibles editables", async () => {
    render(<ConfiguracionVisualPage />);
    expect(await screen.findByText("Identidad visual")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Sistema/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("Nombre de la aplicación")).toHaveValue("GATH");
    expect(screen.getByLabelText("Nombre de la institución")).toHaveValue("CONATEL");
    expect(screen.getByLabelText("Título de la cabecera")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("tab", { name: /Inicio/i }));
    expect(screen.getByLabelText("Título de bienvenida")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("tab", { name: /Módulos/i }));
    expect(screen.getByLabelText("Nombre visible", { selector: "#identidad-modulo_admin_nombre" })).toHaveValue("Administración del sistema");
  });

  it("muestra las imágenes de login, sistema, fondos, favicon y módulos", async () => {
    const user = userEvent.setup();
    render(<ConfiguracionVisualPage />);
    await screen.findByText("Identidad visual");
    await user.click(screen.getByRole("tab", { name: /Imágenes/i }));
    expect(await screen.findByText("Marca y pantallas")).toBeInTheDocument();
    expect(screen.getByText("Logo del sistema")).toBeInTheDocument();
    expect(screen.getByText("Logo o imagen del login")).toBeInTheDocument();
    expect(screen.getByText("Fondo del dashboard")).toBeInTheDocument();
    expect(screen.getByText("Favicon")).toBeInTheDocument();
    expect(screen.getByText("Imágenes de las tarjetas de módulos")).toBeInTheDocument();
    expect(screen.getAllByText("Carnetización").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Autogestión").length).toBeGreaterThan(0);
  });

  it("rechaza textos inválidos y no llama al guardado", async () => {
    const user = userEvent.setup();
    render(<ConfiguracionVisualPage />);
    const input = await screen.findByLabelText("Nombre de la aplicación");
    await user.clear(input);
    await user.type(input, "A");
    await user.click(screen.getByRole("button", { name: /Guardar cambios/i }));
    expect((await screen.findAllByText("Debe tener al menos 2 caracteres.")).length).toBeGreaterThan(0);
    expect(mockActualizarConfig).not.toHaveBeenCalled();
  });

  it("guarda los textos editados de la identidad", async () => {
    const user = userEvent.setup();
    render(<ConfiguracionVisualPage />);
    const input = await screen.findByLabelText("Nombre de la institución");
    await user.clear(input);
    await user.type(input, "CONATEL 2.0 & Telecom");
    await user.click(screen.getByRole("button", { name: /Guardar cambios/i }));
    await waitFor(() => {
      expect(mockActualizarConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          textosWeb: expect.objectContaining({ nombre_institucion: "CONATEL 2.0 & Telecom" }),
        }),
      );
    });
  });

  it("la pestaña Documentos PDF conserva modalidad, vista previa y logos", async () => {
    const user = userEvent.setup();
    render(<ConfiguracionVisualPage />);
    await screen.findByText("Identidad visual");
    await user.click(screen.getByRole("tab", { name: /Documentos PDF/i }));
    expect(screen.getByText("Institucional (Fijo)")).toBeInTheDocument();
    expect(screen.getByText("Genérico (Neutral)")).toBeInTheDocument();
    expect(screen.getByText("Vista previa")).toBeInTheDocument();
    const principal = screen.getByAltText("Logo principal");
    expect(principal.getAttribute("src")).toContain("/api/logos/logo1.png?v=0");
    expect(screen.getByAltText("Cintillo de pie").getAttribute("src")).toContain("/api/cintillos/pie.png?v=0");
  });

  it("muestra logos de respaldo cuando no hay imágenes PDF cargadas", async () => {
    mockGetConfig.mockResolvedValueOnce({
      ...configMock,
      logoPrincipalClave: null, logoPrincipalUrl: null,
      logoSecundarioClave: null, logoSecundarioUrl: null,
      cintilloPieClave: null, cintilloPieUrl: null,
    });
    const user = userEvent.setup();
    render(<ConfiguracionVisualPage />);
    await screen.findByText("Identidad visual");
    await user.click(screen.getByRole("tab", { name: /Documentos PDF/i }));
    expect(screen.getByAltText("Logo principal").getAttribute("src")).toContain("/api/logos/logo1-default.png?v=0");
    expect(screen.getByAltText("Logo secundario").getAttribute("src")).toContain("/api/logos/logo2-default.png?v=0");
    expect(screen.getByAltText("Cintillo de pie").getAttribute("src")).toContain("/api/cintillos/pie-default.png?v=0");
  });

  it("permite cambiar la modalidad PDF a Genérico y guardar", async () => {
    const user = userEvent.setup();
    render(<ConfiguracionVisualPage />);
    await screen.findByText("Identidad visual");
    await user.click(screen.getByRole("tab", { name: /Documentos PDF/i }));
    await user.click(screen.getByText("Genérico (Neutral)"));
    const btnGuardar = screen.getByRole("button", { name: /Guardar modalidad/i });
    expect(btnGuardar).toBeEnabled();
    await user.click(btnGuardar);
    await waitFor(() => {
      expect(mockActualizarConfig).toHaveBeenCalledWith(
        expect.objectContaining({ tipoCintillo: "GENERICO" }),
      );
    });
  });
});
