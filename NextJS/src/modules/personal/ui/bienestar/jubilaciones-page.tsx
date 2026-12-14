"use client";

/**
 * Panel de jubilaciones de Bienestar Social: activos próximos a cumplir los
 * requisitos, con la fecha estimada, la alerta generada y acciones para
 * atenderla o descartarla. Los umbrales se configuran en Parámetros.
 */
import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import useSWR from "swr";
import { toast } from "sonner";
import { Download, ExternalLink, RefreshCw } from "lucide-react";

import PageLayout from "@/components/layout/page-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/components/ui/switch";
import { useDebouncedValor } from "@/shared/hooks/use-debounced-valor";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import type { JubilacionItem } from "../../domain/entities/jubilacion";
import {
  accionJubilacionAction,
  exportarJubilacionesAction,
  listarJubilacionesAction,
} from "../../infrastructure/actions/jubilaciones-actions";
import {
  claseEstado,
  etiquetaAlerta,
  etiquetaEstado,
  formatearFecha,
  textoRestante,
} from "./jubilaciones-ui";

const TAMANO_PAGINA = 25;
export const PERMISO_VER = "bienestar.ver_jubilaciones";
export const PERMISO_GESTIONAR = "bienestar.gestionar_jubilaciones";

const OPCIONES_ESTADO = [
  { valor: "", etiqueta: "Todos" },
  { valor: "ELEGIBLE", etiqueta: "Elegibles" },
  { valor: "PROXIMO", etiqueta: "Próximos" },
  { valor: "DATOS_INCOMPLETOS", etiqueta: "Datos incompletos" },
  { valor: "ANTECEDENTES_INCOMPLETOS", etiqueta: "Antecedentes incompletos" },
];

const OPCIONES_ALERTA = [
  { valor: "", etiqueta: "Todas las alertas" },
  { valor: "PENDIENTE", etiqueta: "Pendientes" },
  { valor: "ATENDIDA", etiqueta: "Atendidas" },
  { valor: "DESCARTADA", etiqueta: "Descartadas" },
];

function descargarBase64(nombre: string, contenidoBase64: string) {
  const binario = atob(contenidoBase64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}

export default function JubilacionesPage() {
  const { data: sesion } = useSession();
  const puedeGestionar = tienePermiso(sesion?.user?.permisos, PERMISO_GESTIONAR);
  const [busquedaTexto, setBusquedaTexto] = useState("");
  const [estado, setEstado] = useState("");
  const [alertaEstado, setAlertaEstado] = useState("");
  const [incluirLejos, setIncluirLejos] = useState(false);
  const [incluirIncompletos, setIncluirIncompletos] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [pendiente, setPendiente] = useState<{
    fila: JubilacionItem;
    accion: "atender" | "descartar" | "reabrir";
  } | null>(null);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const busqueda = useDebouncedValor(busquedaTexto, 350);

  const filtros = {
    q: busqueda,
    estado,
    alerta_estado: alertaEstado,
    incluir_lejos: incluirLejos,
    incluir_incompletos: incluirIncompletos,
    page: pagina,
    page_size: TAMANO_PAGINA,
  };

  const { data, error, isLoading, mutate } = useSWR(
    ["jubilaciones", filtros],
    async () => {
      const resultado = await listarJubilacionesAction(filtros);
      if (!resultado.ok) throw new Error(resultado.mensaje);
      return resultado.datos;
    },
    { keepPreviousData: true },
  );

  const total = data?.total ?? 0;
  const desde = total === 0 ? 0 : (pagina - 1) * TAMANO_PAGINA + 1;
  const hasta = Math.min(pagina * TAMANO_PAGINA, total);
  const resumen = data?.resumen;

  async function confirmarAccion() {
    if (!pendiente) return;
    setGuardando(true);
    const resultado = await accionJubilacionAction(
      pendiente.fila.cedula,
      pendiente.accion,
      motivo,
    );
    setGuardando(false);
    if (!resultado.ok) {
      toast.error(resultado.mensaje);
      return;
    }
    toast.success("Alerta de jubilación actualizada.");
    setPendiente(null);
    setMotivo("");
    await mutate();
  }

  async function exportar() {
    const resultado = await exportarJubilacionesAction(filtros);
    if (!resultado.ok) {
      toast.error(resultado.mensaje);
      return;
    }
    descargarBase64(resultado.datos.nombre, resultado.datos.contenidoBase64);
  }

  return (
    <PageLayout
      title="Jubilaciones"
      description="Trabajadores activos próximos a cumplir la edad y los años de servicio para pasar a pasivo. Los umbrales se configuran en Parámetros del sistema."
      accion={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void mutate()} className="min-h-11">
            <RefreshCw aria-hidden /> Actualizar
          </Button>
          <Button variant="outline" onClick={() => void exportar()} className="min-h-11">
            <Download aria-hidden /> Exportar Excel
          </Button>
        </div>
      }
    >
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { etiqueta: "Evaluados", valor: resumen?.total ?? 0, clase: "text-foreground" },
          { etiqueta: "Elegibles", valor: resumen?.elegibles ?? 0, clase: "text-emerald-700" },
          { etiqueta: "Próximos", valor: resumen?.proximos ?? 0, clase: "text-amber-700" },
          { etiqueta: "Datos incompletos", valor: resumen?.datos_incompletos ?? 0, clase: "text-red-700" },
          { etiqueta: "Atendidas", valor: resumen?.atendidas ?? 0, clase: "text-blue-700" },
        ].map((indicador) => (
          <Card key={indicador.etiqueta}>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{indicador.etiqueta}</p>
              <p className={`text-2xl font-bold ${indicador.clase}`}>{indicador.valor}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <Label htmlFor="jubilaciones-busqueda">Buscar</Label>
            <Input
              id="jubilaciones-busqueda"
              placeholder="Cédula, nombres o apellidos"
              value={busquedaTexto}
              onChange={(evento) => {
                setBusquedaTexto(evento.target.value);
                setPagina(1);
              }}
              className="mt-1"
            />
          </div>
          <div className="w-full lg:w-56">
            <Label htmlFor="jubilaciones-estado">Estado</Label>
            <Select
              value={estado}
              onValueChange={(valor) => {
                setEstado(valor === "TODOS" ? "" : valor);
                setPagina(1);
              }}
            >
              <SelectTrigger id="jubilaciones-estado" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OPCIONES_ESTADO.map((opcion) => (
                  <SelectItem key={opcion.valor || "TODOS"} value={opcion.valor || "TODOS"}>
                    {opcion.etiqueta}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-full lg:w-52">
            <Label htmlFor="jubilaciones-alerta">Alerta</Label>
            <Select
              value={alertaEstado}
              onValueChange={(valor) => {
                setAlertaEstado(valor === "TODAS" ? "" : valor);
                setPagina(1);
              }}
            >
              <SelectTrigger id="jubilaciones-alerta" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OPCIONES_ALERTA.map((opcion) => (
                  <SelectItem key={opcion.valor || "TODAS"} value={opcion.valor || "TODAS"}>
                    {opcion.etiqueta}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 pb-2">
            <Switch
              id="jubilaciones-lejos"
              checked={incluirLejos}
              onCheckedChange={(valor) => {
                setIncluirLejos(valor);
                setPagina(1);
              }}
            />
            <Label htmlFor="jubilaciones-lejos">Incluir lejanos</Label>
          </div>
          <div className="flex items-center gap-2 pb-2">
            <Switch
              id="jubilaciones-incompletos"
              checked={incluirIncompletos}
              onCheckedChange={(valor) => {
                setIncluirIncompletos(valor);
                setPagina(1);
              }}
            />
            <Label htmlFor="jubilaciones-incompletos">Datos incompletos</Label>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="mt-4 flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, indice) => (
            <Skeleton key={indice} className="h-16 w-full" />
          ))}
        </div>
      ) : error ? (
        <p role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error instanceof Error ? error.message : "No se pudo cargar la evaluación."}
        </p>
      ) : (data?.results.length ?? 0) === 0 ? (
        <p className="mt-6 rounded-md border bg-muted/40 p-6 text-center text-muted-foreground">
          No hay trabajadores que coincidan con los filtros.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[64rem] text-sm">
            <thead className="bg-muted/60 text-left">
              <tr>
                <th className="p-3 font-semibold">Trabajador</th>
                <th className="p-3 font-semibold">Dependencia</th>
                <th className="p-3 font-semibold">Edad</th>
                <th className="p-3 font-semibold">Años APN</th>
                <th className="p-3 font-semibold">Elegibilidad</th>
                <th className="p-3 font-semibold">Restante</th>
                <th className="p-3 font-semibold">Estado</th>
                <th className="p-3 font-semibold">Alerta</th>
                <th className="p-3 font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {(data?.results ?? []).map((fila) => (
                <tr key={fila.clave} className="border-t align-top">
                  <td className="p-3">
                    <p className="font-medium">{fila.nombre_completo}</p>
                    <p className="text-muted-foreground">{fila.cedula}</p>
                    {fila.motivos.length > 0 && (
                      <p className="mt-1 max-w-sm text-xs text-red-700">{fila.motivos.join(" ")}</p>
                    )}
                  </td>
                  <td className="p-3">{fila.dependencia_nombre || "—"}</td>
                  <td className="p-3">
                    {fila.edad ?? "—"}
                    {fila.edad_requerida !== null && (
                      <span className="text-muted-foreground"> / {fila.edad_requerida}</span>
                    )}
                  </td>
                  <td className="p-3">
                    {fila.anios_servicio.toFixed(2)}
                    {fila.anios_requeridos !== null && (
                      <span className="text-muted-foreground"> / {fila.anios_requeridos}</span>
                    )}
                  </td>
                  <td className="p-3">{formatearFecha(fila.fecha_elegibilidad)}</td>
                  <td className="p-3">{textoRestante(fila)}</td>
                  <td className="p-3">
                    <Badge variant="outline" className={claseEstado(fila.estado_elegibilidad)}>
                      {etiquetaEstado(fila.estado_elegibilidad)}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <Badge variant="outline">{etiquetaAlerta(fila.alerta_estado)}</Badge>
                    {fila.atendida_por_cedula ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Por {fila.atendida_por_cedula}
                      </p>
                    ) : null}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      <Button asChild variant="ghost" size="sm">
                        <Link href="/personal/consultar">
                          <ExternalLink aria-hidden /> Ficha
                        </Link>
                      </Button>
                      {puedeGestionar && fila.alerta_estado !== "ATENDIDA" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPendiente({ fila, accion: "atender" });
                            setMotivo("");
                          }}
                        >
                          Atender
                        </Button>
                      )}
                      {puedeGestionar && fila.alerta_estado !== "DESCARTADA" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPendiente({ fila, accion: "descartar" });
                            setMotivo("");
                          }}
                        >
                          Descartar
                        </Button>
                      )}
                      {puedeGestionar && fila.alerta_estado !== "PENDIENTE" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPendiente({ fila, accion: "reabrir" });
                            setMotivo("");
                          }}
                        >
                          Reabrir
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          Mostrando {desde}–{hasta} de {total}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={pagina <= 1}
            onClick={() => setPagina((valor) => Math.max(1, valor - 1))}
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            disabled={hasta >= total}
            onClick={() => setPagina((valor) => valor + 1)}
          >
            Siguiente
          </Button>
        </div>
      </div>

      <Dialog open={Boolean(pendiente)} onOpenChange={(abierto) => !abierto && setPendiente(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendiente?.accion === "atender"
                ? "Atender alerta"
                : pendiente?.accion === "descartar"
                  ? "Descartar alerta"
                  : "Reabrir alerta"}
            </DialogTitle>
            <DialogDescription>
              {pendiente?.fila.nombre_completo} ({pendiente?.fila.cedula})
            </DialogDescription>
          </DialogHeader>
          {pendiente?.accion !== "reabrir" && (
            <div>
              <Label htmlFor="jubilaciones-motivo">Motivo (opcional)</Label>
              <Input
                id="jubilaciones-motivo"
                value={motivo}
                onChange={(evento) => setMotivo(evento.target.value)}
                placeholder="Detalle de la gestión realizada"
                className="mt-1"
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendiente(null)} disabled={guardando}>
              Cancelar
            </Button>
            <Button onClick={() => void confirmarAccion()} disabled={guardando}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageLayout>
  );
}
