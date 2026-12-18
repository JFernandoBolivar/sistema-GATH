import { describe, expect, it } from "vitest";

import { filtrarMenuPorPermisos } from "./permiso-menu";
import { puedeVerRuta } from "./evaluador-iam";
import { PERMISOS_POSTULACION } from "./permisos-postulacion";

describe("permisos de ingreso de personal", () => {
  it("abre /captacion/periodos con ver_periodos o gestionar_periodos", () => {
    expect(puedeVerRuta([PERMISOS_POSTULACION.verPeriodos], "/captacion/periodos")).toBe(true);
    expect(puedeVerRuta([PERMISOS_POSTULACION.gestionarPeriodos], "/captacion/periodos/abc")).toBe(
      true,
    );
    expect(puedeVerRuta([PERMISOS_POSTULACION.verBandeja], "/captacion/periodos")).toBe(false);
    expect(puedeVerRuta([], "/captacion/periodos")).toBe(false);
  });

  it("abre el resumen de ingreso con cualquier permiso de una etapa del flujo", () => {
    for (const permiso of [
      PERMISOS_POSTULACION.verBandeja,
      PERMISOS_POSTULACION.verPeriodos,
      PERMISOS_POSTULACION.gestionarPeriodos,
      PERMISOS_POSTULACION.verSolicitudes,
      PERMISOS_POSTULACION.verIngresos,
    ]) {
      expect(puedeVerRuta([permiso], "/ingreso"), permiso).toBe(true);
    }
    expect(puedeVerRuta(["personal.ver"], "/ingreso")).toBe(false);
    expect(puedeVerRuta([], "/ingreso")).toBe(false);
  });

  it("un ítem de menú con permisos alternos basta con uno y se oculta sin ninguno", () => {
    const menu = [
      {
        title: "Ingreso",
        subMenu: [
          { title: "Resumen", permisos: ["postulacion.ver_bandeja", "postulacion.ver_periodos"] },
          {
            title: "Períodos",
            permisos: ["postulacion.ver_periodos", "postulacion.gestionar_periodos"],
          },
        ],
      },
    ];
    expect(
      filtrarMenuPorPermisos(menu, ["postulacion.gestionar_periodos"])[0].subMenu?.map(
        (s) => s.title,
      ),
    ).toEqual(["Períodos"]);
    expect(filtrarMenuPorPermisos(menu, ["cargos.ver"])).toEqual([]);
  });
});
