import { describe, expect, it } from "vitest";

import { deserializarDatosBorrador, serializarDatosBorrador } from "./borrador-registro";

describe("serializarDatosBorrador", () => {
  it("convierte fechas a ISO y excluye la foto", () => {
    const datos = serializarDatosBorrador({
      nombres: "Ana",
      fecha_nacimiento: new Date("1990-05-01T00:00:00.000Z"),
      formacion_complementaria: [{ fecha_inicio: new Date("2020-01-15T00:00:00.000Z") }],
      file: new File(["x"], "foto.jpg", { type: "image/jpeg" }),
    });
    expect(datos.nombres).toBe("Ana");
    expect(datos.fecha_nacimiento).toBe("1990-05-01T00:00:00.000Z");
    expect(datos.formacion_complementaria).toEqual([
      { fecha_inicio: "2020-01-15T00:00:00.000Z" },
    ]);
    expect(datos).not.toHaveProperty("file");
  });
});

describe("deserializarDatosBorrador", () => {
  it("revive las fechas ISO sin tocar textos normales", () => {
    const datos = deserializarDatosBorrador({
      nombres: "Ana",
      fecha_nacimiento: "1990-05-01T00:00:00.000Z",
      formacion_complementaria: [{ fecha_inicio: "2020-01-15T00:00:00.000Z" }],
      telefono_movil: "04141234567",
    });
    expect(datos.fecha_nacimiento).toBeInstanceOf(Date);
    expect(datos.formacion_complementaria?.[0]?.fecha_inicio).toBeInstanceOf(Date);
    expect(datos.telefono_movil).toBe("04141234567");
  });
});
