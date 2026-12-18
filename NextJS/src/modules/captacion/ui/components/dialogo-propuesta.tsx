"use client";

import { useMemo, useState } from "react";
import { Briefcase, Building2, Info, Loader2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LIMITES_TEXTO } from "@/shared/domain/validation/limites-texto";
import {
  nombreCargoPropuesta,
  nombreOficinaPropuesta,
  type DatosPropuesta,
  type PropuestaCargo,
} from "../../domain/expediente";
import {
  esCargoOficinaCompleto,
  SelectorCargoOficina,
  type EstadoCatalogosCargo,
  type ValorCargoOficina,
} from "./selector-cargo-oficina";

interface Props {
  inicial: PropuestaCargo;
  titulo: string;
  etiquetaConfirmar: string;
  pendiente?: boolean;
  error?: string | null;
  onConfirmar: (datos: DatosPropuesta) => void;
  onCancelar: () => void;
}

function propuestaCompleta(p: PropuestaCargo): boolean {
  const cargo = p.cargoId !== null || Boolean(nombreCargoPropuesta(p).trim());
  const oficina =
    p.dependenciaId !== null ||
    p.direccionGeneralId !== null ||
    p.direccionLineaId !== null ||
    p.coordinacionId !== null ||
    Boolean(nombreOficinaPropuesta(p).trim());
  return cargo && oficina;
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  if (!valor) return null;
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </dt>
      <dd className="break-words text-sm font-semibold">{valor}</dd>
    </div>
  );
}

/**
 * Propuesta de cargo y oficina al abrir hacia Presupuesto.
 *
 * Regla de oro: los datos del cargo principal ya se capturaron una vez. Si la propuesta está completa se muestra
 * un resumen de solo lectura y se envía sin volver a pedir los selectores; solo si la persona pulsa «Cambiar cargo
 * u oficina» se abre el formulario precargado.
 */
export function DialogoPropuesta({
  inicial,
  titulo,
  etiquetaConfirmar,
  pendiente = false,
  error,
  onConfirmar,
  onCancelar,
}: Props) {
  const completa = useMemo(() => propuestaCompleta(inicial), [inicial]);
  const [editando, setEditando] = useState(!completa);
  const [estadoCat, setEstadoCat] = useState<EstadoCatalogosCargo>("cargando");
  const [intentado, setIntentado] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [observaciones, setObservaciones] = useState("");
  const [valor, setValor] = useState<ValorCargoOficina>({
    cargoId: inicial.cargoId,
    cargoEspecificoId: inicial.cargoEspecificoId,
    tipoNominaId: inicial.tipoNominaId,
    dependenciaId: inicial.dependenciaId,
    direccionGeneralId: inicial.direccionGeneralId,
    direccionLineaId: inicial.direccionLineaId,
    coordinacionId: inicial.coordinacionId,
    cargoTexto: inicial.cargoTexto,
    oficinaTexto: inicial.oficinaTexto,
  });

  const cargoNombre =
    nombreCargoPropuesta(inicial) || (inicial.cargoId ? "Cargo registrado en el catálogo" : "");
  const oficinaNombre =
    nombreOficinaPropuesta(inicial) ||
    (inicial.dependenciaId ? "Oficina registrada en la estructura" : "");
  const nombres = inicial.nombres ?? {};
  const oficinaDetalle = [
    nombres.direccion_general,
    nombres.direccion_linea,
    nombres.coordinacion,
    nombres.dependencia,
  ]
    .filter(Boolean)
    .join(" › ");

  function confirmarResumen() {
    // Sin datos: el backend conserva la propuesta actual, que ya está completa y validada.
    onConfirmar({});
  }

  function confirmarEdicion() {
    setIntentado(true);
    setErrorLocal(null);
    const { cargoOk, oficinaOk } = esCargoOficinaCompleto(valor, estadoCat);
    if (!cargoOk || !oficinaOk) return;
    if (estadoCat === "error") {
      const datos: DatosPropuesta = {};
      if (valor.cargoTexto.trim()) datos.cargo_texto = valor.cargoTexto.trim();
      if (valor.oficinaTexto.trim()) datos.oficina_texto = valor.oficinaTexto.trim();
      if (observaciones.trim()) datos.observaciones = observaciones.trim();
      onConfirmar(datos);
      return;
    }
    const datos: DatosPropuesta = {
      cargo_id: valor.cargoId,
      cargo_especifico_id: valor.cargoEspecificoId,
      tipo_nomina_id: valor.tipoNominaId,
      dependencia_id: valor.dependenciaId,
      direccion_general_id: valor.direccionGeneralId,
      direccion_linea_id: valor.direccionLineaId,
      coordinacion_id: valor.coordinacionId,
    };
    if (observaciones.trim()) datos.observaciones = observaciones.trim();
    onConfirmar(datos);
  }

  const errorVisible = error ?? errorLocal;
  const { cargoOk, oficinaOk } = esCargoOficinaCompleto(valor, estadoCat);

  return (
    <Dialog open onOpenChange={(a) => (!a && !pendiente ? onCancelar() : undefined)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            {editando
              ? "Ajuste el cargo o la oficina propuestos. Presupuesto usará estos datos para buscar la plaza."
              : "Revise la propuesta de Captación. Si es correcta, confirme para continuar; solo cámbiela si necesita otro cargo u oficina."}
          </DialogDescription>
        </DialogHeader>

        {!editando ? (
          <div className="flex flex-col gap-4">
            <section
              className="flex flex-col gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4"
              aria-label="Propuesta de Captación"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex min-w-0 items-start gap-2">
                  <Briefcase className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Cargo
                    </p>
                    <p
                      className="break-words text-base font-semibold"
                      data-testid="propuesta-cargo"
                    >
                      {cargoNombre || "Sin cargo propuesto"}
                    </p>
                  </div>
                </div>
                <div className="flex min-w-0 items-start gap-2">
                  <Building2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Oficina
                    </p>
                    <p
                      className="break-words text-base font-semibold"
                      data-testid="propuesta-oficina"
                    >
                      {oficinaNombre || "Sin oficina propuesta"}
                    </p>
                  </div>
                </div>
              </div>
              {(nombres.cargo_especifico || nombres.tipo_nomina || oficinaDetalle) && (
                <dl className="grid gap-3 border-t border-primary/15 pt-3 sm:grid-cols-2">
                  <Dato etiqueta="Cargo específico" valor={nombres.cargo_especifico ?? ""} />
                  <Dato etiqueta="Tipo de nómina" valor={nombres.tipo_nomina ?? ""} />
                  {oficinaDetalle ? (
                    <div className="sm:col-span-2">
                      <Dato etiqueta="Ubicación organizativa" valor={oficinaDetalle} />
                    </div>
                  ) : null}
                </dl>
              )}
            </section>
            <p className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/20 p-3 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              La propuesta se toma del cargo principal del expediente. No necesita volver a
              escribirla salvo que desee cambiarla.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <SelectorCargoOficina
              valor={valor}
              onChange={setValor}
              idPrefijo="prop"
              onEstadoCatalogos={setEstadoCat}
              permitirTextoLibreSiFalla
              disabled={pendiente}
              errorCargo={intentado && !cargoOk ? "Seleccione el cargo." : undefined}
              errorOficina={intentado && !oficinaOk ? "Seleccione la dependencia." : undefined}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prop-observaciones">Observaciones (opcional)</Label>
              <Textarea
                id="prop-observaciones"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                maxLength={LIMITES_TEXTO.observacion.max}
                className="h-24"
                disabled={pendiente}
              />
            </div>
          </div>
        )}

        {errorVisible ? (
          <p
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
          >
            {errorVisible}
          </p>
        ) : null}

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {editando ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (completa) {
                    setEditando(false);
                    setIntentado(false);
                    setErrorLocal(null);
                  } else {
                    onCancelar();
                  }
                }}
                disabled={pendiente}
              >
                {completa ? "Volver al resumen" : "Cancelar"}
              </Button>
              <Button
                type="button"
                onClick={confirmarEdicion}
                disabled={pendiente || estadoCat === "cargando"}
              >
                {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {etiquetaConfirmar}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
                Cancelar
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditando(true)}
                disabled={pendiente}
              >
                <Pencil aria-hidden /> Cambiar cargo u oficina
              </Button>
              <Button type="button" onClick={confirmarResumen} disabled={pendiente}>
                {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {etiquetaConfirmar}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
