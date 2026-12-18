import { camposDeVentana1 } from "../../domain/datos-ventana1";
import {
  nombreCargoPropuesta,
  nombreOficinaPropuesta,
  type DetalleExpediente,
} from "../../domain/expediente";
import { formatearFechaHora } from "../../domain/formato";

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  const vacio = valor === "No informado" || valor === "—";
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </dt>
      <dd
        className={
          vacio ? "text-[15px] italic text-muted-foreground" : "break-words text-[15px] font-medium"
        }
      >
        {valor}
      </dd>
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
      <h3 className="mb-3 text-base font-semibold">{titulo}</h3>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

/** Datos iniciales y del expediente, en lenguaje legible. */
export function SeccionDatos({ detalle }: { detalle: DetalleExpediente }) {
  const { postulante, expediente } = detalle;
  const propuesta = expediente.propuesta;
  const cargo = nombreCargoPropuesta(propuesta);
  const oficina = nombreOficinaPropuesta(propuesta);
  const nombres = propuesta.nombres ?? {};
  const hayPropuesta = Boolean(
    cargo ||
    oficina ||
    propuesta.cargoId !== null ||
    propuesta.dependenciaId !== null ||
    propuesta.direccionGeneralId !== null,
  );
  const esTextoLibre = Boolean(
    (cargo && propuesta.cargoId === null) ||
    (oficina &&
      [
        propuesta.dependenciaId,
        propuesta.direccionGeneralId,
        propuesta.direccionLineaId,
        propuesta.coordinacionId,
      ].every((id) => id === null)),
  );
  const etapaDatos =
    expediente.ventana === 1
      ? "Datos iniciales"
      : expediente.ventana === 2
        ? "Datos complementarios"
        : "Sin plazo activo";
  return (
    <div className="flex flex-col gap-4">
      <Bloque titulo="Postulante">
        <Fila etiqueta="Cédula" valor={postulante.cedula} />
        <Fila
          etiqueta="Nombres y apellidos"
          valor={`${postulante.nombres} ${postulante.apellidos}`.trim()}
        />
        <Fila etiqueta="Correo" valor={postulante.correo || "No informado"} />
        <Fila etiqueta="Teléfono móvil" valor={postulante.telefonoMovil || "No informado"} />
      </Bloque>
      <Bloque titulo="Datos iniciales">
        {camposDeVentana1(detalle.datosVentana1).map((c) => (
          <Fila key={c.etiqueta} etiqueta={c.etiqueta} valor={c.valor} />
        ))}
      </Bloque>
      <Bloque titulo="Expediente">
        <Fila etiqueta="Apertura" valor={formatearFechaHora(expediente.fechaApertura)} />
        <Fila etiqueta="Etapa de datos" valor={etapaDatos} />
        <Fila
          etiqueta="Plazo para completar datos"
          valor={formatearFechaHora(expediente.venceEl)}
        />
        {expediente.fechaCierre ? (
          <Fila etiqueta="Cierre" valor={formatearFechaHora(expediente.fechaCierre)} />
        ) : null}
        {expediente.observaciones ? (
          <Fila etiqueta="Observaciones" valor={expediente.observaciones} />
        ) : null}
      </Bloque>
      {hayPropuesta ? (
        <Bloque titulo="Propuesta de cargo y oficina">
          <div className="min-w-0">
            <dt className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Cargo propuesto
              {esTextoLibre ? (
                <span className="rounded-full border border-warning/40 bg-warning-soft px-2 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-warning">
                  Dato legado
                </span>
              ) : null}
            </dt>
            <dd className="break-words text-[15px] font-medium">
              {cargo || (propuesta.cargoId ? "Cargo registrado en el catálogo" : "No informado")}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Oficina propuesta
            </dt>
            <dd className="break-words text-[15px] font-medium">
              {oficina ||
                (propuesta.dependenciaId ? "Oficina registrada en la estructura" : "No informado")}
            </dd>
          </div>
          {nombres.cargo_especifico ? (
            <Fila etiqueta="Cargo específico" valor={nombres.cargo_especifico} />
          ) : null}
          {nombres.tipo_nomina ? (
            <Fila etiqueta="Tipo de nómina" valor={nombres.tipo_nomina} />
          ) : null}
        </Bloque>
      ) : null}
    </div>
  );
}
