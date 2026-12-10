"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { CampoTelefono } from "@/shared/ui/components/campo-telefono";
import {
  contactoEmergenciaDesdeDatos,
  cuerpoContactoEmergencia,
  LIMITES_VENTANA2,
  type CatalogosVentana2,
  type ValoresContactoEmergencia,
} from "../../domain/ventana2";
import { crearEsquemaContactoEmergencia } from "../schema/schema-ventana2";
import { CampoSelect, CampoTexto } from "./campos";
import { hora, marcarErroresServidor, PieSeccion, TarjetaSeccion, validarEstricto, type GuardarSeccion } from "./comun";

interface Props {
  datos: Record<string, unknown>;
  catalogos: CatalogosVentana2;
  guardar: GuardarSeccion;
  onContinuar: () => void;
  onAnterior?: () => void;
  validarAlEntrar?: boolean;
}

const aOpciones = (lista: ReadonlyArray<{ id: number; nombre: string }>) =>
  lista.map((o) => ({ valor: String(o.id), texto: o.nombre }));

export function SeccionContactoEmergencia({ datos, catalogos, guardar, onContinuar, onAnterior, validarAlEntrar }: Props) {
  const [guardando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [guardadoA, setGuardadoA] = useState<string | null>(null);
  const esquema = useMemo(() => crearEsquemaContactoEmergencia(), []);

  const form = useForm<ValoresContactoEmergencia>({
    resolver: zodResolver(esquema) as unknown as Resolver<ValoresContactoEmergencia>,
    defaultValues: contactoEmergenciaDesdeDatos(datos),
    mode: "onChange",
  });

  useEffect(() => {
    if (validarAlEntrar) validarEstricto(form, esquema);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function guardarSeccion(avanzar: boolean) {
    setError(null);
    if (avanzar && !validarEstricto(form, esquema)) {
      setError("Completa el contacto o déjalo vacío para continuar.");
      return;
    }
    if (!(await form.trigger())) {
      setError("Revisa los campos marcados en rojo.");
      return;
    }
    const valores = form.getValues();
    iniciar(async () => {
      const r = await guardar({ contacto_emergencia: cuerpoContactoEmergencia(valores) });
      if (!r.ok) {
        setError(marcarErroresServidor(form, "emergencia", r.errores) ? "Revisa los campos marcados en rojo." : r.mensaje);
        return;
      }
      setGuardadoA(hora(new Date()));
      if (avanzar) onContinuar();
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()} noValidate className="flex flex-col gap-5">
        <TarjetaSeccion
          titulo="Contacto de emergencia"
          descripcion="Opcional. Una persona de confianza a quien podamos llamar si hace falta."
        >
          <CampoTexto
            control={form.control}
            name="nombre"
            etiqueta="Nombre completo"
            maxLength={LIMITES_VENTANA2.nombre}
            autoComplete="name"
            className="sm:col-span-2"
          />
          <CampoSelect
            control={form.control}
            name="parentescoId"
            etiqueta="Parentesco"
            opciones={aOpciones(catalogos.parentescosEmergencia)}
            placeholder="Elige el parentesco"
          />
          <FormField
            control={form.control}
            name="telefono"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Teléfono</FormLabel>
                <FormControl>
                  <CampoTelefono
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    tipo="cualquiera"
                    invalido={!!form.formState.errors.telefono}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Si empiezas a llenarlo, completa nombre, parentesco y teléfono. Si no lo necesitas, déjalo vacío.
          </p>
        </TarjetaSeccion>
        <PieSeccion
          onGuardar={() => void guardarSeccion(false)}
          onGuardarYSeguir={() => void guardarSeccion(true)}
          onAnterior={onAnterior}
          guardando={guardando}
          guardadoA={guardadoA}
          error={error}
        />
      </form>
    </Form>
  );
}
