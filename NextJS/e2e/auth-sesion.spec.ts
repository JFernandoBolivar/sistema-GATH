import { test, expect, type Page } from "@playwright/test";

import { EMAIL, PASSWORD, iniciarSesionE2E } from "./credenciales";

async function iniciarSesion(page: Page) {
  await iniciarSesionE2E(page);
}

test.describe("Ciclo de vida de sesión, tokens y aviso de inactividad E2E", () => {
  test("1. Autenticación exitosa y verificación de cookies HttpOnly (dj_access y dj_refresh)", async ({
    page,
    context,
  }) => {
    await iniciarSesion(page);

    const cookies = await context.cookies();
    const accessCookie = cookies.find((c) => c.name === "dj_access");
    const refreshCookie = cookies.find((c) => c.name === "dj_refresh");

    expect(accessCookie, "cookie dj_access debe existir").toBeDefined();
    expect(accessCookie?.httpOnly, "dj_access debe ser HttpOnly").toBe(true);

    expect(refreshCookie, "cookie dj_refresh debe existir").toBeDefined();
    expect(refreshCookie?.httpOnly, "dj_refresh debe ser HttpOnly").toBe(true);
  });

  test("2. Flujo completo de inactividad: aviso a los 14 min, extensión de sesión y auto-logout tras período de gracia", async ({
    page,
  }) => {
    // Instalar reloj virtual para controlar el paso del tiempo de forma determinista
    await page.clock.install();
    await iniciarSesion(page);
    await page.waitForLoadState("domcontentloaded");
    // El temporizador de inactividad se monta con la hidratación: esperar la
    // pantalla de inicio evita adelantar el reloj antes de que exista.
    await expect(page.getByRole("heading", { name: /Sistema de Informaci/i })).toBeVisible({
      timeout: 20_000,
    });

    // A. Antes de los 14 minutos no debe existir el modal de advertencia
    await expect(page.getByText(/Tu sesión está por cerrarse por inactividad/i)).toHaveCount(0);

    // B. Avanzamos 14 minutos de inactividad (IDLE_TIMEOUT - GRACE_PERIOD = 840s)
    // Se espera un instante real para que el efecto del temporizador se monte
    // antes de adelantar el reloj virtual (si no, el aviso nunca se programa).
    await page.waitForTimeout(3_000);
    await page.clock.fastForward(14 * 60 * 1000);

    // C. Debe mostrarse la ventana modal de aviso con sus componentes
    const modalAviso = page.getByText(/Tu sesión está por cerrarse por inactividad/i);
    await expect(modalAviso).toBeVisible({ timeout: 5_000 });

    const btnPermanecer = page.getByRole("button", { name: /Permanecer en la sesión/i });
    const btnCerrar = page.getByRole("button", { name: /Cerrar sesión/i });
    await expect(btnPermanecer).toBeVisible();
    await expect(btnCerrar).toBeVisible();
    await expect(page.getByText(/Se cerrará automáticamente en \d+ segundos/i)).toBeVisible();

    // D. Probar botón "Permanecer en la sesión": extiende tokens y reinicia timer
    await btnPermanecer.click();

    // El diálogo debe cerrarse y el usuario continúa autenticado
    await expect(modalAviso).toHaveCount(0);
    expect(page.url()).toContain("/dashboard");

    // E. Avanzamos nuevamente 14 minutos: el modal debe reaparecer
    await page.clock.fastForward(14 * 60 * 1000);
    await expect(modalAviso).toBeVisible({ timeout: 5_000 });

    // F. Dejar transcurrir los 60 segundos de gracia sin intervención
    await page.clock.fastForward(61 * 1000);

    // G. El sistema debe cerrar la sesión automáticamente y redirigir a /login
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });

  test("3. Cierre voluntario de sesión desde el aviso de inactividad", async ({ page }) => {
    await page.clock.install();
    await iniciarSesion(page);
    await page.waitForLoadState("domcontentloaded");
    await expect(page.getByRole("heading", { name: /Sistema de Informaci/i })).toBeVisible({
      timeout: 20_000,
    });

    // Avanzamos 14 minutos para gatillar el aviso
    await page.clock.fastForward(14 * 60 * 1000);
    const btnCerrar = page.getByRole("button", { name: /Cerrar sesión/i });
    await expect(btnCerrar).toBeVisible({ timeout: 5_000 });

    // El usuario pulsa voluntariamente "Cerrar sesión"
    await btnCerrar.click();

    // Debe redirigir de inmediato a /login
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });

  test("4. Alternancia del botón de ojo (ver/ocultar) y validación de correo institucional", async ({
    page,
  }) => {
    await page.goto("/login");

    const inputEmail = page.getByLabel(/correo electrónico/i);
    const inputPassword = page.getByLabel("Contraseña:");
    const botonOjo = page.getByRole("button", { name: /mostrar clave|ocultar clave/i });

    await expect(inputEmail).toBeVisible();
    await expect(inputPassword).toBeVisible();
    await expect(botonOjo).toBeVisible();

    // Llenar contraseña y verificar alternancia de visibilidad
    await inputPassword.fill(PASSWORD);
    await expect(inputPassword).toHaveAttribute("type", "password");

    // Clic en ojo: muestra la contraseña en texto plano
    await botonOjo.click();
    await expect(inputPassword).toHaveAttribute("type", "text");

    // Clic en ojo de nuevo: vuelve a ocultar la contraseña
    await botonOjo.click();
    await expect(inputPassword).toHaveAttribute("type", "password");

    // Iniciar sesión con el correo institucional completo
    await inputEmail.fill(EMAIL);
    await page.getByRole("button", { name: /iniciar sesión/i }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
  });

  test("5. Un access token vencido se renueva en paralelo sin cerrar la sesión", async ({
    page,
    context,
  }) => {
    await iniciarSesion(page);
    await page.goto("/reportes/graficos", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Panel gráfico/i })).toBeVisible({
      timeout: 20_000,
    });

    const cookies = await context.cookies();
    const access = cookies.find((c) => c.name === "dj_access");
    const refresh = cookies.find((c) => c.name === "dj_refresh");
    expect(access).toBeDefined();
    expect(refresh).toBeDefined();

    // Simula el access token vencido dejando intacto el refresh válido.
    await context.addCookies([{ ...access!, value: "access-token-vencido-de-prueba" }]);
    const refreshAntes = refresh!.value;

    await page.goto("/reportes/graficos", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/reportes\/graficos/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: /Panel gráfico/i })).toBeVisible({
      timeout: 30_000,
    });
    await page.waitForTimeout(2_000);

    await expect(page).not.toHaveURL(/\/login/);
    const despues = await context.cookies();
    const accessDespues = despues.find((c) => c.name === "dj_access");
    const refreshDespues = despues.find((c) => c.name === "dj_refresh");
    expect(accessDespues?.value).not.toBe("access-token-vencido-de-prueba");
    expect(accessDespues?.value.length).toBeGreaterThan(20);
    expect(refreshDespues?.value).not.toBe(refreshAntes);
    await expect(page.getByRole("heading", { name: /Panel gráfico/i })).toBeVisible();
  });

  test("6. La sesión no se cierra antes de los 15 minutos y avisa durante el último minuto", async ({
    page,
  }) => {
    await page.clock.install();
    await iniciarSesion(page);
    await page.waitForLoadState("domcontentloaded");
    await expect(page.getByRole("heading", { name: /Sistema de Informaci/i })).toBeVisible({
      timeout: 20_000,
    });
    await page.waitForTimeout(3_000);

    const modal = page.getByText(/Tu sesión está por cerrarse por inactividad/i);

    // Antes de los 14 minutos: sigue en el dashboard y no hay aviso.
    await page.clock.fastForward(13 * 60 * 1000 + 50 * 1000);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(modal).toHaveCount(0);

    // Al llegar al minuto final: aparece el aviso, pero la sesión sigue activa.
    await page.clock.fastForward(20 * 1000);
    await expect(modal).toBeVisible({ timeout: 5_000 });
    await expect(page).toHaveURL(/\/dashboard/);

    // Transcurren 45 s del minuto de gracia: todavía no se ha cerrado.
    await page.clock.fastForward(45 * 1000);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(modal).toBeVisible();

    // Al completarse los 15 minutos de inactividad: cierre y redirección a /login.
    await page.clock.fastForward(10 * 1000);
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });
});
