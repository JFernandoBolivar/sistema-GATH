import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import {
  columnasPorDefecto,
  MAX_COLUMNAS_PDF,
} from "../../application/catalogos/columnas-reportes";
import { SelectorColumnasReporte } from "./selector-columnas-reporte";

function Harness({
  initial = columnasPorDefecto("empleados"),
  categoria = "empleados",
}: {
  initial?: string[];
  categoria?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <SelectorColumnasReporte categoria={categoria} value={value} onChange={setValue} />
      <output data-testid="seleccion">{value.join(",")}</output>
    </div>
  );
}

describe("SelectorColumnasReporte", () => {
  it("muestra las columnas obligatorias bloqueadas y el contador", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    expect(screen.getByText("10 / 11")).toBeInTheDocument();
    const cedula = screen.getByRole("checkbox", { name: "Cédula" });
    expect(cedula).toBeDisabled();
    expect(cedula).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Nombres" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Apellidos" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Restablecer/ })).toBeDisabled();

    const tipoNomina = screen.getByRole("checkbox", { name: "Tipo de nómina" });
    await user.click(tipoNomina);
    expect(cedula).toBeChecked();
    expect(screen.getByTestId("seleccion")).not.toHaveTextContent("tipo_nomina");

    const fecha = screen.getByRole("checkbox", { name: "Fecha de nacimiento" });
    await user.click(fecha);
    expect(screen.getByTestId("seleccion")).toHaveTextContent(/fecha_nacimiento$/);
  });

  it("reordena con botones accesibles y restablece los valores por defecto", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Subir Apellidos" }));
    expect(screen.getByTestId("seleccion")).toHaveTextContent("apellidos,nombres");

    await user.click(screen.getByRole("button", { name: "Bajar Apellidos" }));
    expect(screen.getByTestId("seleccion")).toHaveTextContent("nombres,apellidos");

    await user.click(screen.getByRole("checkbox", { name: "Grado" }));
    expect(screen.getByRole("button", { name: /Restablecer/ })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: /Restablecer/ }));

    expect(screen.getByTestId("seleccion")).toHaveTextContent(
      columnasPorDefecto("empleados").join(","),
    );
    expect(screen.getByText("10 / 11")).toBeInTheDocument();
  });

  it("bloquea columnas opcionales al llegar al máximo", () => {
    const llenas = [...columnasPorDefecto("empleados"), "grado"];
    expect(llenas).toHaveLength(MAX_COLUMNAS_PDF);
    render(<Harness initial={llenas} />);

    expect(screen.getByText("11 / 11")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Estatus" })).toBeDisabled();
    expect(screen.getByText(/Alcanzó el máximo de 11 columnas/)).toBeInTheDocument();
  });

  it("muestra el error de ancho cuando la combinación no cabe", () => {
    const anchas = [
      "cedula",
      "nombres",
      "apellidos",
      "direccion_exacta",
      "cargo",
      "cargo_especifico",
      "organismo_adscrito",
      "direccion_general",
      "direccion_linea",
      "dependencia",
      "municipio_residencia",
    ];
    render(<Harness initial={anchas} />);

    expect(screen.getByRole("alert")).toHaveTextContent(/no cabe en el ancho del PDF/);
  });

  it("funciona con el catálogo de familiares y sus obligatorias", () => {
    render(<Harness initial={columnasPorDefecto("familiares")} categoria="familiares" />);

    expect(screen.getByText("8 / 11")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Cédula Empleado" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Nombre Familiar" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Segundo nombre" })).toBeEnabled();
  });
});
