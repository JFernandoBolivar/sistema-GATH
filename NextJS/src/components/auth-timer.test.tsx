import { render, screen, act, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("#/auth", () => ({
  signOut: vi.fn(),
  signIn: vi.fn(),
  auth: vi.fn(),
}));

const { mockCerrarSesionAction, mockExtenderSesionAction } = vi.hoisted(() => ({
  mockCerrarSesionAction: vi.fn().mockResolvedValue({ success: true }),
  mockExtenderSesionAction: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(),
}));

vi.mock("@/modules/auth/infrastructure/actions/auth-actions", () => ({
  cerrarSesionAction: mockCerrarSesionAction,
  extenderSesionAction: mockExtenderSesionAction,
}));

import { useSession } from "next-auth/react";
import { AuthController, CLAVE_ACTIVIDAD_LOCAL, GRACE_PERIOD, IDLE_TIMEOUT } from "./auth-timer";

describe("AuthController (temporizador de inactividad de 15 minutos)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("define IDLE_TIMEOUT en 15 minutos y GRACE_PERIOD en 60 segundos", () => {
    expect(IDLE_TIMEOUT).toBe(15 * 60 * 1000);
    expect(GRACE_PERIOD).toBe(60 * 1000);
  });

  it("no muestra el diálogo si no hay sesión activa", () => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "unauthenticated",
      update: vi.fn(),
    });

    render(<AuthController />);
    expect(
      screen.queryByText(/Tu sesión está por cerrarse por inactividad/i),
    ).not.toBeInTheDocument();
  });

  it("muestra el diálogo de advertencia tras 14 minutos de inactividad", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);

    // Antes de los 14 minutos no debe mostrarse
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000 - 1000);
    });
    expect(
      screen.queryByText(/Tu sesión está por cerrarse por inactividad/i),
    ).not.toBeInTheDocument();

    // A los 14 minutos exactos (IDLE_TIMEOUT - GRACE_PERIOD) aparece
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText(/Tu sesión está por cerrarse por inactividad/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Permanecer en la sesión/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cerrar sesión/i })).toBeInTheDocument();
  });

  it("hace logout si transcurre el período de gracia de 60 segundos sin interacción", async () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);

    // Avanzar hasta que salte el diálogo (14 min)
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });

    // Avanzar los 60 segundos de gracia
    await act(async () => {
      vi.advanceTimersByTime(60 * 1000);
    });

    expect(mockCerrarSesionAction).toHaveBeenCalled();
  });

  it("al presionar 'Permanecer en la sesión' llama a extenderSesionAction y oculta el diálogo", async () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);

    // Disparar diálogo
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });

    const extendBtn = screen.getByRole("button", {
      name: /Permanecer en la sesión/i,
    });

    await act(async () => {
      fireEvent.click(extendBtn);
    });

    expect(mockExtenderSesionAction).toHaveBeenCalled();
    expect(
      screen.queryByText(/Tu sesión está por cerrarse por inactividad/i),
    ).not.toBeInTheDocument();
  });

  it("si renovar falla por un problema temporal mantiene el aviso y muestra el error", async () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });
    mockExtenderSesionAction.mockResolvedValueOnce({
      success: false,
      reintentable: true,
      message: "Sin conexión con el servidor.",
    });

    render(<AuthController />);
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Permanecer en la sesión/i }));
    });

    expect(screen.getByText(/Tu sesión está por cerrarse por inactividad/i)).toBeInTheDocument();
    expect(screen.getByRole("alert").textContent).toContain("Sin conexión con el servidor.");
    expect(mockCerrarSesionAction).not.toHaveBeenCalled();
  });

  it("si la sesión ya expiró al intentar renovarla, cierra sesión", async () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User", role: { nombre_rol: "ADMINISTRADOR" } } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });
    mockExtenderSesionAction.mockResolvedValueOnce({
      success: false,
      message: "Tu sesión expiró. Inicia sesión nuevamente.",
    });

    render(<AuthController />);
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Permanecer en la sesión/i }));
    });

    expect(mockCerrarSesionAction).toHaveBeenCalled();
  });

  it("al presionar 'Cerrar sesión' llama a cerrarSesionAction inmediatamente y oculta el diálogo", async () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);

    // Disparar diálogo a los 14 minutos
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });

    const logoutBtn = screen.getByRole("button", {
      name: /Cerrar sesión/i,
    });

    await act(async () => {
      fireEvent.click(logoutBtn);
    });

    expect(mockCerrarSesionAction).toHaveBeenCalled();
    expect(
      screen.queryByText(/Tu sesión está por cerrarse por inactividad/i),
    ).not.toBeInTheDocument();
  });

  it("la actividad del usuario (mousemove, keypress) antes de los 14 minutos reinicia el contador de inactividad", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);

    // Avanzar 10 minutos (600s)
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000);
    });

    // Simular evento de actividad (ej. movimiento del ratón)
    act(() => {
      fireEvent.mouseMove(document);
    });

    // Avanzar 10 minutos más desde el evento (a los 20 min totales, pero 10 min de la última actividad)
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000);
    });

    // Como se reinició, a los 10 minutos no debe mostrarse aún
    expect(
      screen.queryByText(/Tu sesión está por cerrarse por inactividad/i),
    ).not.toBeInTheDocument();

    // Avanzar 4 minutos más (14 min desde la última actividad)
    act(() => {
      vi.advanceTimersByTime(4 * 60 * 1000);
    });

    // Ahora sí debe mostrarse
    expect(screen.getByText(/Tu sesión está por cerrarse por inactividad/i)).toBeInTheDocument();
  });

  it("la actividad en otra pestaña reinicia el contador y evita un cierre prematuro", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000);
    });

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: CLAVE_ACTIVIDAD_LOCAL,
          newValue: `${Date.now()}:otra-pestana`,
        }),
      );
    });

    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000);
    });
    expect(
      screen.queryByText(/Tu sesión está por cerrarse por inactividad/i),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4 * 60 * 1000);
    });
    expect(screen.getByText(/Tu sesión está por cerrarse por inactividad/i)).toBeInTheDocument();
  });

  it("la tecla de actividad (keydown) también reinicia el contador de inactividad", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000);
    });
    act(() => {
      fireEvent.keyDown(document, { key: "ArrowDown" });
    });
    act(() => {
      vi.advanceTimersByTime(5 * 60 * 1000);
    });
    expect(
      screen.queryByText(/Tu sesión está por cerrarse por inactividad/i),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(9 * 60 * 1000);
    });
    expect(screen.getByText(/Tu sesión está por cerrarse por inactividad/i)).toBeInTheDocument();
  });

  it("la cuenta regresiva decrece segundo a segundo en el aviso", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);

    // Disparar diálogo
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });

    expect(screen.getByText(/Se cerrará automáticamente en 60 segundos/i)).toBeInTheDocument();

    // Avanzar 5 segundos
    act(() => {
      vi.advanceTimersByTime(5 * 1000);
    });

    expect(screen.getByText(/Se cerrará automáticamente en 55 segundos/i)).toBeInTheDocument();
  });

  it("la actividad pasiva mientras el modal está abierto no descarta el aviso", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test User" } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });

    render(<AuthController />);

    // Disparar diálogo
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });

    expect(screen.getByText(/Tu sesión está por cerrarse por inactividad/i)).toBeInTheDocument();

    // Eventos pasivos del usuario mientras el modal está abierto
    act(() => {
      fireEvent.mouseMove(document);
      fireEvent.keyDown(document, { key: "Shift" });
    });

    // El diálogo DEBE permanecer abierto (exige acción explícita en los botones)
    expect(screen.getByText(/Tu sesión está por cerrarse por inactividad/i)).toBeInTheDocument();
  });

  it("llama useSession de forma incondicional en cada render (rules-of-hooks)", () => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "unauthenticated",
      update: vi.fn(),
    });

    const { rerender } = render(<AuthController />);
    rerender(<AuthController />);

    expect(vi.mocked(useSession)).toHaveBeenCalledTimes(2);
  });

  it("no oculta el error de useSession: se propaga al error boundary", () => {
    vi.mocked(useSession).mockImplementation(() => {
      throw new Error("sin SessionProvider");
    });
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<AuthController />)).toThrow("sin SessionProvider");
    expect(mockCerrarSesionAction).not.toHaveBeenCalled();

    consola.mockRestore();
  });
});

describe("AuthController: a dónde manda el cierre de sesión según el rol", () => {
  let destino = "";

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    destino = "";
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        set href(valor: string) {
          destino = valor;
        },
        get href() {
          return destino;
        },
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function sesionConRol(rol: string) {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: { id: "1", name: "Test", role: { nombre_rol: rol } } as never,
        expires: "2099-01-01",
      },
      status: "authenticated",
      update: vi.fn(),
    });
  }

  async function dejarPasarLaInactividad() {
    render(<AuthController />);
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });
    await act(async () => {
      vi.advanceTimersByTime(60 * 1000);
    });
  }

  it("un postulante inactivo vuelve a su acceso con el aviso «Tu sesión terminó»", async () => {
    sesionConRol("POSTULANTE");
    await dejarPasarLaInactividad();
    expect(mockCerrarSesionAction).toHaveBeenCalled();
    expect(destino).toBe("/postulacion/acceso?motivo=sesion");
  });

  it("un empleado inactivo sigue yendo a /login (nunca al acceso del postulante)", async () => {
    sesionConRol("ADMINISTRADOR");
    await dejarPasarLaInactividad();
    expect(destino).toBe("/login");
  });

  it("si el postulante cierra la sesión por su cuenta no se le dice que «terminó»", async () => {
    sesionConRol("POSTULANTE");
    render(<AuthController />);
    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Cerrar sesión/i }));
    });
    expect(destino).toBe("/postulacion/acceso");
  });
});
