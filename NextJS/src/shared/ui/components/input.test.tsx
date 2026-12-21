import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Input } from "@/shared/ui/components/input";

describe("Input shadcn con saneamiento por tipo", () => {
  it("en type=number rechaza letras, e, +, - y decimales no permitidos", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Input aria-label="Cantidad" type="number" onChange={onChange} />);
    const input = screen.getByRole("spinbutton", { name: "Cantidad" });

    await user.type(input, "1a2e+3.-4");
    expect(input).toHaveValue(1234);
  });

  it("permite decimales solo si el paso los indica y un único punto", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Monto" type="number" step="0.01" />);
    const input = screen.getByRole("spinbutton", { name: "Monto" });

    await user.type(input, "12.5.9x");
    expect(input).toHaveValue(12.59);
  });

  it("permite decimales con step numérico y un único punto", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Opacidad" type="number" step={0.5} />);
    const input = screen.getByRole("spinbutton", { name: "Opacidad" });

    await user.type(input, "12.5.9x");
    expect(input).toHaveValue(12.59);
  });

  it("permite negativos solo cuando min es negativo", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Input aria-label="Rotación" type="number" min={-180} />);
    const input = screen.getByRole("spinbutton", { name: "Rotación" });
    await user.type(input, "-45");
    expect(input).toHaveValue(-45);
    unmount();

    render(<Input aria-label="Rotación" type="number" min={0} />);
    const positivo = screen.getByRole("spinbutton", { name: "Rotación" });
    await user.type(positivo, "-45");
    expect(positivo).toHaveValue(45);
  });

  it("inputMode numérico limpia letras aunque el input sea de texto", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Código" inputMode="numeric" />);
    const input = screen.getByRole("textbox", { name: "Código" });

    await user.type(input, "A1b2-3");
    expect(input).toHaveValue("123");
  });

  it("por nombre de campo: cédula solo números y nombres solo letras", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Input aria-label="Cédula" name="cedula" />
        <Input aria-label="Nombres" name="nombres" />
      </>,
    );
    const cedula = screen.getByRole("textbox", { name: "Cédula" });
    const nombres = screen.getByRole("textbox", { name: "Nombres" });

    await user.type(cedula, "V12a-34");
    expect(cedula).toHaveValue("1234");

    await user.type(nombres, "Ana2 #Pérez");
    expect(nombres).toHaveValue("Ana Pérez");
  });

  it("soloLetras bloquea cifras y conserva acentos, espacios y apóstrofos", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Nombre" soloLetras />);
    const input = screen.getByRole("textbox", { name: "Nombre" });

    await user.type(input, "José O'Brien 7");
    expect(input).toHaveValue("José O'Brien ");
  });

  it("sanea el color hexadecimal a #RRGGBB", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Color" soloHexadecimal maxLength={7} />);
    const input = screen.getByRole("textbox", { name: "Color" });

    await user.type(input, "12abZZ34");
    expect(input).toHaveValue("#12AB34");
  });

  it("sanea al pegar y conserva la referencia del input", () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<Input ref={ref} aria-label="Cédula" inputMode="numeric" />);
    const input = screen.getByRole("textbox", { name: "Cédula" });
    expect(ref.current).toBe(input);

    fireEvent.paste(input, {
      clipboardData: { getData: () => "V-12.345.678" },
    });
    expect(input).toHaveValue("12345678");
  });
});
